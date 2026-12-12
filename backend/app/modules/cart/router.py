from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends

from app.core.dependencies import (
    CurrentUser,
    DbSession,
    OptionalUser,
    get_guest_token,
)
from app.core.logging import request_id_ctx
from app.modules.cart.schemas import (
    CartAddItemRequest,
    CartDiscountPreviewRequest,
    CartDiscountPreviewResponse,
    CartResponse,
    CartUpdateItemRequest,
)
from app.modules.cart.service import CartService
from app.schemas.common import APIResponse, ResponseMeta

router = APIRouter(prefix="/cart", tags=["Cart"])


@router.get("", response_model=APIResponse[CartResponse])
async def get_cart(
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
) -> APIResponse[CartResponse]:
    cart = await CartService(db).get_cart(
        user_id=current_user.id if current_user else None,
        guest_token=guest_token,
    )
    return APIResponse(
        data=cart,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post("/items", response_model=APIResponse[CartResponse])
async def add_cart_item(
    payload: CartAddItemRequest,
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
) -> APIResponse[CartResponse]:
    cart = await CartService(db).add_item(
        payload,
        user_id=current_user.id if current_user else None,
        guest_token=guest_token,
    )
    return APIResponse(
        data=cart,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch("/items/{item_id}", response_model=APIResponse[CartResponse])
async def update_cart_item(
    item_id: UUID,
    payload: CartUpdateItemRequest,
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
) -> APIResponse[CartResponse]:
    cart = await CartService(db).update_item(
        item_id,
        payload,
        user_id=current_user.id if current_user else None,
        guest_token=guest_token,
    )
    return APIResponse(
        data=cart,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.delete("/items/{item_id}", response_model=APIResponse[CartResponse])
async def remove_cart_item(
    item_id: UUID,
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
) -> APIResponse[CartResponse]:
    cart = await CartService(db).remove_item(
        item_id,
        user_id=current_user.id if current_user else None,
        guest_token=guest_token,
    )
    return APIResponse(
        data=cart,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post("/merge", response_model=APIResponse[CartResponse])
async def merge_guest_cart(
    current_user: CurrentUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
) -> APIResponse[CartResponse]:
    cart = await CartService(db).merge_guest_cart(
        user_id=current_user.id,
        guest_token=guest_token,
    )
    return APIResponse(
        data=cart,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/apply-discount",
    response_model=APIResponse[CartDiscountPreviewResponse],
)
async def preview_cart_discount(
    payload: CartDiscountPreviewRequest,
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
) -> APIResponse[CartDiscountPreviewResponse]:
    preview = await CartService(db).preview_discount(
        payload.code,
        user_id=current_user.id if current_user else None,
        guest_token=guest_token,
    )
    return APIResponse(
        data=preview,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
