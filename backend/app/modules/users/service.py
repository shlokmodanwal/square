from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError, UnauthorizedError
from app.core.security import hash_password, verify_password
from app.modules.auth.repository import RefreshTokenRepository
from app.modules.users.models import User, UserAddress
from app.modules.users.repository import AddressRepository, UserRepository
from app.modules.users.schemas import (
    AddressCreateRequest,
    AddressUpdateRequest,
    ChangePasswordRequest,
    UpdateProfileRequest,
)


class UsersService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.users = UserRepository(session)
        self.addresses = AddressRepository(session)

    async def update_profile(
        self, user: User, payload: UpdateProfileRequest
    ) -> User:
        if payload.phone is not None and payload.phone != user.phone:
            existing = await self.users.get_by_phone(payload.phone)
            if existing is not None and existing.id != user.id:
                raise ConflictError("Phone number is already linked to another account.")
            user.phone = payload.phone

        if payload.full_name is not None:
            user.full_name = payload.full_name.strip()

        await self.session.commit()
        await self.session.refresh(user)
        return user

    async def change_password(
        self, user: User, payload: ChangePasswordRequest
    ) -> None:
        if not verify_password(payload.current_password, user.password_hash):
            raise UnauthorizedError("Current password is incorrect.")
        user.password_hash = hash_password(payload.new_password)
        await RefreshTokenRepository(self.session).revoke_all_for_user(user.id)
        await self.session.commit()

    async def list_addresses(self, user_id: UUID) -> list[UserAddress]:
        return await self.addresses.list_for_user(user_id)

    async def create_address(
        self, user_id: UUID, payload: AddressCreateRequest
    ) -> UserAddress:
        if payload.is_default:
            await self.addresses.clear_default(user_id)

        address = UserAddress(
            user_id=user_id,
            label=payload.label.strip(),
            recipient_name=payload.recipient_name.strip(),
            phone=payload.phone.strip(),
            line1=payload.line1.strip(),
            line2=payload.line2.strip() if payload.line2 else None,
            city=payload.city.strip(),
            state=payload.state.strip(),
            postal_code=payload.postal_code.strip(),
            country=payload.country.upper(),
            is_default=payload.is_default,
        )
        await self.addresses.create(address)
        await self.session.commit()
        await self.session.refresh(address)
        return address

    async def update_address(
        self, user_id: UUID, address_id: UUID, payload: AddressUpdateRequest
    ) -> UserAddress:
        address = await self.addresses.get_owned(user_id, address_id)
        if address is None:
            raise NotFoundError("Address not found.")

        if payload.is_default is True:
            await self.addresses.clear_default(user_id)

        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(address, field, value)

        await self.session.commit()
        await self.session.refresh(address)
        return address

    async def delete_address(self, user_id: UUID, address_id: UUID) -> None:
        address = await self.addresses.get_owned(user_id, address_id)
        if address is None:
            raise NotFoundError("Address not found.")
        await self.addresses.delete(address)
        await self.session.commit()
