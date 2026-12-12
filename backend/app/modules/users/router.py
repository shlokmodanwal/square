from uuid import UUID

from fastapi import APIRouter, status

from app.core.dependencies import CurrentUser, DbSession
from app.core.logging import request_id_ctx
from app.modules.users.schemas import (
    AddressCreateRequest,
    AddressResponse,
    AddressUpdateRequest,
    ChangePasswordRequest,
    UpdateProfileRequest,
    UserProfileResponse,
)
from app.modules.users.service import UsersService
from app.schemas.common import APIResponse, MessageResponse, ResponseMeta

router = APIRouter(prefix="/users", tags=["Users"])


@router.get("/me", response_model=APIResponse[UserProfileResponse])
async def get_my_profile(current_user: CurrentUser) -> APIResponse[UserProfileResponse]:
    return APIResponse(
        data=UserProfileResponse.model_validate(current_user),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch("/me", response_model=APIResponse[UserProfileResponse])
async def update_my_profile(
    payload: UpdateProfileRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[UserProfileResponse]:
    updated = await UsersService(db).update_profile(current_user, payload)
    return APIResponse(
        data=UserProfileResponse.model_validate(updated),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch("/me/password", response_model=APIResponse[MessageResponse])
async def update_my_password(
    payload: ChangePasswordRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    await UsersService(db).change_password(current_user, payload)
    return APIResponse(
        data=MessageResponse(message="Password updated successfully."),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/me/addresses", response_model=APIResponse[list[AddressResponse]])
async def list_my_addresses(
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[list[AddressResponse]]:
    items = await UsersService(db).list_addresses(current_user.id)
    return APIResponse(
        data=[AddressResponse.model_validate(addr) for addr in items],
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/me/addresses",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[AddressResponse],
)
async def create_my_address(
    payload: AddressCreateRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[AddressResponse]:
    created = await UsersService(db).create_address(current_user.id, payload)
    return APIResponse(
        data=AddressResponse.model_validate(created),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch(
    "/me/addresses/{address_id}",
    response_model=APIResponse[AddressResponse],
)
async def update_my_address(
    address_id: UUID,
    payload: AddressUpdateRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[AddressResponse]:
    updated = await UsersService(db).update_address(current_user.id, address_id, payload)
    return APIResponse(
        data=AddressResponse.model_validate(updated),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.delete(
    "/me/addresses/{address_id}",
    response_model=APIResponse[MessageResponse],
)
async def delete_my_address(
    address_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    await UsersService(db).delete_address(current_user.id, address_id)
    return APIResponse(
        data=MessageResponse(message="Address deleted."),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
