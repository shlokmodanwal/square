from decimal import Decimal
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.orders.models import Order, OrderItem
from app.modules.products.models import ProductVariant
from app.modules.reviews.models import Review
from app.repositories.base import BaseRepository


class ReviewRepository(BaseRepository[Review]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, Review)

    async def get_by_user_and_product(
        self, user_id: UUID, product_id: UUID
    ) -> Review | None:
        stmt = select(Review).where(
            Review.user_id == user_id,
            Review.product_id == product_id,
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def list_for_product(
        self, product_id: UUID, *, offset: int = 0, limit: int = 20
    ) -> tuple[list[Review], int]:
        base = select(Review).where(
            Review.product_id == product_id,
            Review.is_approved.is_(True),
        )
        total = int(
            (
                await self.session.execute(
                    select(func.count()).select_from(base.subquery())
                )
            ).scalar_one()
        )
        items = list(
            (
                await self.session.execute(
                    base.order_by(Review.created_at.desc()).offset(offset).limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return items, total

    async def find_verified_order_item_id(
        self, user_id: UUID, product_id: UUID
    ) -> UUID | None:
        stmt = (
            select(OrderItem.id)
            .join(Order, Order.id == OrderItem.order_id)
            .join(ProductVariant, ProductVariant.id == OrderItem.variant_id)
            .where(
                Order.user_id == user_id,
                ProductVariant.product_id == product_id,
                Order.order_status.in_(
                    [
                        "confirmed",
                        "in_print_queue",
                        "printing",
                        "quality_check",
                        "packed",
                        "shipped",
                        "delivered",
                    ]
                ),
            )
            .limit(1)
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def compute_product_rating_stats(
        self, product_id: UUID
    ) -> tuple[Decimal, int]:
        stmt = select(
            func.coalesce(func.avg(Review.rating), 0),
            func.count(Review.id),
        ).where(Review.product_id == product_id, Review.is_approved.is_(True))
        avg_val, count_val = (await self.session.execute(stmt)).one()
        return Decimal(str(round(float(avg_val), 2))), int(count_val)
