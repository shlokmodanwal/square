from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.bulk_orders.models import BulkOrderQuote, BulkOrderRequest
from app.repositories.base import BaseRepository


class BulkOrderRepository(BaseRepository[BulkOrderRequest]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, BulkOrderRequest)

    async def get_by_request_number(
        self, request_number: str
    ) -> BulkOrderRequest | None:
        stmt = (
            select(BulkOrderRequest)
            .options(selectinload(BulkOrderRequest.quotes))
            .where(BulkOrderRequest.request_number == request_number.strip().upper())
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def list_for_user(
        self, user_id: UUID, *, offset: int = 0, limit: int = 20
    ) -> tuple[list[BulkOrderRequest], int]:
        base = select(BulkOrderRequest).where(BulkOrderRequest.user_id == user_id)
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
                    base.options(selectinload(BulkOrderRequest.quotes))
                    .order_by(BulkOrderRequest.created_at.desc())
                    .offset(offset)
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return rows, total

    async def list_all(
        self,
        *,
        status_filter: str | None = None,
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[list[BulkOrderRequest], int]:
        base = select(BulkOrderRequest)
        if status_filter:
            base = base.where(BulkOrderRequest.status == status_filter)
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
                    base.options(selectinload(BulkOrderRequest.quotes))
                    .order_by(BulkOrderRequest.created_at.desc())
                    .offset(offset)
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return rows, total

    async def get_quote(
        self, bulk_order_id: UUID, quote_id: UUID
    ) -> BulkOrderQuote | None:
        stmt = select(BulkOrderQuote).where(
            BulkOrderQuote.id == quote_id,
            BulkOrderQuote.bulk_order_id == bulk_order_id,
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()
