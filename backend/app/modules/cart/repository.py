from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.admin.models import Discount
from app.modules.cart.models import Cart, CartItem
from app.repositories.base import BaseRepository


class CartRepository(BaseRepository[Cart]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, Cart)

    async def get_by_user_id(self, user_id: UUID) -> Cart | None:
        stmt = (
            select(Cart)
            .options(selectinload(Cart.items))
            .where(Cart.user_id == user_id)
            .execution_options(populate_existing=True)
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_by_guest_token(self, guest_token: str) -> Cart | None:
        stmt = (
            select(Cart)
            .options(selectinload(Cart.items))
            .where(Cart.guest_token == guest_token)
            .execution_options(populate_existing=True)
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_item_by_id(self, cart_id: UUID, item_id: UUID) -> CartItem | None:
        stmt = select(CartItem).where(
            CartItem.id == item_id,
            CartItem.cart_id == cart_id,
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def find_matching_item(
        self,
        *,
        cart_id: UUID,
        item_type: str,
        variant_id: UUID,
        custom_design_id: UUID | None,
    ) -> CartItem | None:
        stmt = select(CartItem).where(
            CartItem.cart_id == cart_id,
            CartItem.item_type == item_type,
            CartItem.variant_id == variant_id,
        )
        if custom_design_id is None:
            stmt = stmt.where(CartItem.custom_design_id.is_(None))
        else:
            stmt = stmt.where(CartItem.custom_design_id == custom_design_id)
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_active_discount_by_code(self, code: str) -> Discount | None:
        stmt = select(Discount).where(
            func.upper(Discount.code) == code.strip().upper(),
            Discount.is_active.is_(True),
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()
