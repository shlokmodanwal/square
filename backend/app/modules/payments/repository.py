from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.orders.models import Order
from app.modules.payments.models import Payment, PaymentWebhookEvent
from app.repositories.base import BaseRepository


class PaymentRepository(BaseRepository[Payment]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, Payment)

    async def get_by_razorpay_order_id_for_update(
        self, razorpay_order_id: str
    ) -> Payment | None:
        stmt = (
            select(Payment)
            .where(Payment.razorpay_order_id == razorpay_order_id)
            .with_for_update()
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_by_id_for_update(self, payment_id: UUID) -> Payment | None:
        stmt = select(Payment).where(Payment.id == payment_id).with_for_update()
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_by_order_id(self, order_id: UUID) -> Payment | None:
        stmt = select(Payment).where(Payment.order_id == order_id)
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_order_with_items(self, order_id: UUID) -> Order | None:
        stmt = (
            select(Order)
            .options(selectinload(Order.items))
            .where(Order.id == order_id)
            .with_for_update()
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_webhook_event(self, event_id: str) -> PaymentWebhookEvent | None:
        stmt = select(PaymentWebhookEvent).where(
            PaymentWebhookEvent.razorpay_event_id == event_id
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()
