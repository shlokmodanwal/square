from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.inventory.models import (
    InventoryLevel,
    InventoryMovement,
    InventoryReservation,
)
from app.modules.products.models import Product, ProductVariant


class InventoryRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_level_for_update(self, variant_id: UUID) -> InventoryLevel | None:
        stmt = (
            select(InventoryLevel)
            .where(InventoryLevel.variant_id == variant_id)
            .with_for_update()
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_levels_for_update(
        self, variant_ids: list[UUID]
    ) -> dict[UUID, InventoryLevel]:
        if not variant_ids:
            return {}
        ordered_ids = sorted(set(variant_ids))
        stmt = (
            select(InventoryLevel)
            .where(InventoryLevel.variant_id.in_(ordered_ids))
            .order_by(InventoryLevel.variant_id.asc())
            .with_for_update()
        )
        rows = (await self.session.execute(stmt)).scalars().all()
        return {row.variant_id: row for row in rows}

    async def list_inventory(
        self,
        *,
        q: str | None = None,
        low_stock_only: bool = False,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[list[tuple[InventoryLevel, ProductVariant, Product]], int]:
        stmt = (
            select(InventoryLevel, ProductVariant, Product)
            .join(ProductVariant, ProductVariant.id == InventoryLevel.variant_id)
            .join(Product, Product.id == ProductVariant.product_id)
        )
        if q:
            pattern = f"%{q.strip()}%"
            stmt = stmt.where(
                ProductVariant.sku.ilike(pattern) | Product.title.ilike(pattern)
            )
        if low_stock_only:
            stmt = stmt.where(
                (InventoryLevel.quantity_on_hand - InventoryLevel.quantity_reserved)
                <= InventoryLevel.low_stock_threshold
            )

        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = int((await self.session.execute(count_stmt)).scalar_one())

        rows = (
            await self.session.execute(
                stmt.order_by(
                    (InventoryLevel.quantity_on_hand - InventoryLevel.quantity_reserved).asc(),
                    ProductVariant.id.asc(),
                )
                .offset(offset)
                .limit(limit)
            )
        ).all()
        return [(lvl, var, prod) for lvl, var, prod in rows], total

    async def list_movements(
        self, variant_id: UUID, *, offset: int = 0, limit: int = 50
    ) -> tuple[list[InventoryMovement], int]:
        base = select(InventoryMovement).where(
            InventoryMovement.variant_id == variant_id
        )
        total = int(
            (
                await self.session.execute(
                    select(func.count()).select_from(base.subquery())
                )
            ).scalar_one()
        )
        rows = list(
            (
                await self.session.execute(
                    base.order_by(InventoryMovement.created_at.desc())
                    .offset(offset)
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return rows, total

    async def list_active_reservations_for_order(
        self, order_id: UUID
    ) -> list[InventoryReservation]:
        stmt = (
            select(InventoryReservation)
            .where(
                InventoryReservation.order_id == order_id,
                InventoryReservation.status == "active",
            )
            .order_by(InventoryReservation.variant_id.asc())
            .with_for_update()
        )
        return list((await self.session.execute(stmt)).scalars().all())
