from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import cache_delete_prefix
from app.core.config import get_settings
from app.core.exceptions import InsufficientStockError, NotFoundError, SquareError
from app.modules.inventory.models import (
    InventoryLevel,
    InventoryMovement,
    InventoryReservation,
)
from app.modules.inventory.repository import InventoryRepository
from app.modules.inventory.schemas import (
    InventoryAdjustRequest,
    InventoryItemResponse,
)
from app.utils.pagination import clamp_pagination


class InventoryService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = InventoryRepository(session)

    async def list_inventory(
        self,
        *,
        q: str | None = None,
        low_stock_only: bool = False,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[InventoryItemResponse], int, int, int]:
        bounds = clamp_pagination(page, page_size)
        rows, total = await self.repo.list_inventory(
            q=q,
            low_stock_only=low_stock_only,
            offset=bounds.offset,
            limit=bounds.page_size,
        )
        items = [
            InventoryItemResponse(
                variant_id=lvl.variant_id,
                sku=var.sku,
                product_title=prod.title,
                size=var.size,
                color_name=var.color_name,
                quantity_on_hand=lvl.quantity_on_hand,
                quantity_reserved=lvl.quantity_reserved,
                available_quantity=max(0, lvl.quantity_on_hand - lvl.quantity_reserved),
                low_stock_threshold=lvl.low_stock_threshold,
                is_low_stock=(lvl.quantity_on_hand - lvl.quantity_reserved)
                <= lvl.low_stock_threshold,
            )
            for lvl, var, prod in rows
        ]
        return items, total, bounds.page, bounds.page_size

    async def adjust_stock(
        self,
        variant_id: UUID,
        payload: InventoryAdjustRequest,
        *,
        actor_id: UUID | None = None,
    ) -> InventoryLevel:
        level = await self.repo.get_level_for_update(variant_id)
        if level is None:
            raise NotFoundError("Inventory record not found for variant.")

        new_on_hand = level.quantity_on_hand + payload.delta
        if new_on_hand < 0:
            raise SquareError("Stock on hand cannot drop below zero.")
        if new_on_hand < level.quantity_reserved:
            raise SquareError(
                "Cannot reduce stock below currently reserved checkout quantity."
            )

        level.quantity_on_hand = new_on_hand
        self.session.add(
            InventoryMovement(
                variant_id=variant_id,
                delta=payload.delta,
                reason=payload.reason,
                actor_id=actor_id,
                notes=payload.notes,
            )
        )
        await self.session.commit()
        await self.session.refresh(level)
        await cache_delete_prefix("products:")
        return level

    async def update_threshold(
        self, variant_id: UUID, low_stock_threshold: int
    ) -> InventoryLevel:
        level = await self.repo.get_level_for_update(variant_id)
        if level is None:
            raise NotFoundError("Inventory record not found for variant.")
        level.low_stock_threshold = low_stock_threshold
        await self.session.commit()
        await self.session.refresh(level)
        return level

    async def reserve_items(
        self,
        *,
        order_id: UUID,
        items_qty: dict[UUID, int],
    ) -> None:
        """Atomically reserve stock for an order inside an active DB transaction."""
        levels = await self.repo.get_levels_for_update(list(items_qty.keys()))
        settings = get_settings()
        expires_at = datetime.now(UTC) + timedelta(
            minutes=settings.INVENTORY_RESERVATION_TTL_MINUTES
        )

        for variant_id in sorted(items_qty.keys()):
            qty = items_qty[variant_id]
            level = levels.get(variant_id)
            if level is None:
                raise NotFoundError(f"Inventory not initialized for variant {variant_id}.")
            available = level.quantity_on_hand - level.quantity_reserved
            if available < qty:
                raise InsufficientStockError(
                    f"Only {max(0, available)} units available for requested item."
                )
            level.quantity_reserved += qty
            self.session.add(
                InventoryReservation(
                    variant_id=variant_id,
                    order_id=order_id,
                    quantity=qty,
                    status="active",
                    expires_at=expires_at,
                )
            )

    async def commit_order_reservations(self, order_id: UUID) -> int:
        """Commit active holds once payment is captured (inside caller transaction)."""
        reservations = await self.repo.list_active_reservations_for_order(order_id)
        if not reservations:
            return 0
        levels = await self.repo.get_levels_for_update(
            [r.variant_id for r in reservations]
        )
        committed_count = 0
        for res in reservations:
            level = levels.get(res.variant_id)
            if level is None:
                continue
            level.quantity_reserved = max(0, level.quantity_reserved - res.quantity)
            level.quantity_on_hand = max(0, level.quantity_on_hand - res.quantity)
            res.status = "committed"
            committed_count += 1
            self.session.add(
                InventoryMovement(
                    variant_id=res.variant_id,
                    delta=-res.quantity,
                    reason="order_commit",
                    reference_id=order_id,
                    notes="Payment captured stock deduction",
                )
            )
        return committed_count

    async def release_order_reservations(self, order_id: UUID) -> None:
        """Release active holds when an unpaid order is cancelled (inside caller transaction)."""
        reservations = await self.repo.list_active_reservations_for_order(order_id)
        if not reservations:
            return
        levels = await self.repo.get_levels_for_update(
            [r.variant_id for r in reservations]
        )
        for res in reservations:
            level = levels.get(res.variant_id)
            if level is None:
                continue
            level.quantity_reserved = max(0, level.quantity_reserved - res.quantity)
            res.status = "released"
