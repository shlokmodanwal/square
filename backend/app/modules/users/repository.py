from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.users.models import User, UserAddress
from app.repositories.base import BaseRepository


class UserRepository(BaseRepository[User]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, User)

    async def get_by_email(self, email: str) -> User | None:
        stmt = select(User).where(User.email == email.lower())
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_by_phone(self, phone: str) -> User | None:
        stmt = select(User).where(User.phone == phone)
        return (await self.session.execute(stmt)).scalar_one_or_none()


class AddressRepository(BaseRepository[UserAddress]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, UserAddress)

    async def list_for_user(self, user_id: UUID) -> list[UserAddress]:
        stmt = (
            select(UserAddress)
            .where(UserAddress.user_id == user_id)
            .order_by(UserAddress.is_default.desc(), UserAddress.created_at.desc())
        )
        return list((await self.session.execute(stmt)).scalars().all())

    async def get_owned(self, user_id: UUID, address_id: UUID) -> UserAddress | None:
        stmt = select(UserAddress).where(
            UserAddress.id == address_id,
            UserAddress.user_id == user_id,
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def clear_default(self, user_id: UUID) -> None:
        stmt = (
            update(UserAddress)
            .where(UserAddress.user_id == user_id, UserAddress.is_default.is_(True))
            .values(is_default=False)
        )
        await self.session.execute(stmt)
