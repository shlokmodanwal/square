from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.admin.models import Discount
from app.modules.bulk_orders.models import BulkOrderRequest
from app.modules.custom_designs.models import CustomDesign
from app.modules.inventory.models import InventoryLevel
from app.modules.orders.models import Order, OrderItem
from app.modules.users.models import User


class AdminRepository:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session

    async def get_analytics_overview(self) -> dict[str, int]:
        paid_orders_stmt = select(
            func.count(Order.id),
            func.coalesce(func.sum(Order.total_paise), 0),
        ).where(Order.payment_status == "captured")
        order_count, total_rev = (
            await self.session.execute(paid_orders_stmt)
        ).one()
        total_orders_int = int(order_count)
        total_rev_int = int(total_rev)

        channel_stmt = (
            select(
                OrderItem.item_type,
                func.coalesce(func.sum(OrderItem.line_total_paise), 0),
            )
            .join(Order, Order.id == OrderItem.order_id)
            .where(Order.payment_status == "captured")
            .group_by(OrderItem.item_type)
        )
        channel_rows = (await self.session.execute(channel_stmt)).all()
        channel_map = {str(k): int(v) for k, v in channel_rows}

        pending_reviews = int(
            (
                await self.session.execute(
                    select(func.count(CustomDesign.id)).where(
                        CustomDesign.approval_status == "pending_review"
                    )
                )
            ).scalar_one()
        )

        open_bulk = int(
            (
                await self.session.execute(
                    select(func.count(BulkOrderRequest.id)).where(
                        BulkOrderRequest.status.in_(
                            ["submitted", "under_review", "quoted", "in_production"]
                        )
                    )
                )
            ).scalar_one()
        )

        low_stock = int(
            (
                await self.session.execute(
                    select(func.count(InventoryLevel.variant_id)).where(
                        (
                            InventoryLevel.quantity_on_hand
                            - InventoryLevel.quantity_reserved
                        )
                        <= InventoryLevel.low_stock_threshold
                    )
                )
            ).scalar_one()
        )

        customers = int(
            (
                await self.session.execute(
                    select(func.count(User.id)).where(User.role == "customer")
                )
            ).scalar_one()
        )

        aov = total_rev_int // total_orders_int if total_orders_int > 0 else 0
        return {
            "total_revenue_paise": total_rev_int,
            "total_orders": total_orders_int,
            "average_order_value_paise": aov,
            "ready_made_revenue_paise": channel_map.get("ready_made", 0),
            "custom_print_revenue_paise": channel_map.get("custom_print", 0),
            "pending_design_reviews": pending_reviews,
            "open_bulk_requests": open_bulk,
            "low_stock_sku_count": low_stock,
            "total_customers": customers,
        }

    async def list_paid_orders_for_series(self) -> list[tuple[datetime, int]]:
        cutoff = datetime.now(UTC) - timedelta(days=365)
        stmt = (
            select(Order.created_at, Order.total_paise)
            .where(Order.payment_status == "captured", Order.created_at >= cutoff)
            .order_by(Order.created_at.asc())
        )
        rows = (await self.session.execute(stmt)).all()
        return [(dt, int(total)) for dt, total in rows]

    async def list_top_skus(self, limit: int = 8) -> list[tuple[str, str, int, int]]:
        stmt = (
            select(
                OrderItem.sku_snapshot,
                OrderItem.product_title_snapshot,
                func.sum(OrderItem.quantity).label("units"),
                func.sum(OrderItem.line_total_paise).label("rev"),
            )
            .join(Order, Order.id == OrderItem.order_id)
            .where(Order.payment_status == "captured")
            .group_by(OrderItem.sku_snapshot, OrderItem.product_title_snapshot)
            .order_by(func.sum(OrderItem.line_total_paise).desc())
            .limit(limit)
        )
        rows = (await self.session.execute(stmt)).all()
        return [(str(s), str(t), int(u), int(r)) for s, t, u, r in rows]

    async def list_orders(
        self,
        *,
        status: str | None = None,
        payment_status: str | None = None,
        q: str | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[list[Order], int]:
        base = select(Order)
        if status:
            base = base.where(Order.order_status == status)
        if payment_status:
            base = base.where(Order.payment_status == payment_status)
        if q:
            pattern = f"%{q.strip()}%"
            base = base.where(
                Order.order_number.ilike(pattern) | Order.guest_email.ilike(pattern)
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
                    base.options(
                        selectinload(Order.items),
                        selectinload(Order.status_history),
                    )
                    .order_by(Order.created_at.desc())
                    .offset(offset)
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return rows, total

    async def list_customers(
        self,
        *,
        q: str | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[list[tuple[User, int, int]], int]:
        base = select(User)
        if q:
            pattern = f"%{q.strip()}%"
            base = base.where(
                User.email.ilike(pattern) | User.full_name.ilike(pattern)
            )
        total = int(
            (
                await self.session.execute(
                    select(func.count()).select_from(base.subquery())
                )
            ).scalar_one()
        )
        users = list(
            (
                await self.session.execute(
                    base.order_by(User.created_at.desc()).offset(offset).limit(limit)
                )
            )
            .scalars()
            .all()
        )
        if not users:
            return [], total

        user_ids = [u.id for u in users]
        agg_stmt = (
            select(
                Order.user_id,
                func.count(Order.id),
                func.coalesce(func.sum(Order.total_paise), 0),
            )
            .where(Order.user_id.in_(user_ids), Order.payment_status == "captured")
            .group_by(Order.user_id)
        )
        agg_map = {
            uid: (int(cnt), int(tot))
            for uid, cnt, tot in (await self.session.execute(agg_stmt)).all()
            if uid is not None
        }
        return [
            (u, agg_map.get(u.id, (0, 0))[0], agg_map.get(u.id, (0, 0))[1])
            for u in users
        ], total

    async def list_discounts(self) -> list[Discount]:
        stmt = select(Discount).order_by(Discount.created_at.desc())
        return list((await self.session.execute(stmt)).scalars().all())

    async def get_discount_by_code(self, code: str) -> Discount | None:
        stmt = select(Discount).where(func.upper(Discount.code) == code.strip().upper())
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_discount_by_id(self, discount_id: UUID) -> Discount | None:
        return await self.session.get(Discount, discount_id)
