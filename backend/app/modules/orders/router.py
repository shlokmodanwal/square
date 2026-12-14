from typing import Annotated

from fastapi import APIRouter, Depends, Header, Query

from app.core.dependencies import (
    CurrentUser,
    DbSession,
    OptionalUser,
    get_guest_token,
)
from app.core.logging import request_id_ctx
from app.core.rate_limit import rate_limit
from app.modules.orders.schemas import (
    CheckoutRequest,
    CheckoutResponse,
    OrderResponse,
    TrackOrderRequest,
)
from app.modules.orders.service import OrdersService
from app.schemas.common import APIResponse, PaginationMeta, ResponseMeta

router = APIRouter(prefix="/orders", tags=["Orders"])


@router.post(
    "/checkout",
    response_model=APIResponse[CheckoutResponse],
    dependencies=[Depends(rate_limit(scope="orders_checkout", max_requests=10, window_seconds=60))],
)
async def checkout_order(
    payload: CheckoutRequest,
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
    idempotency_key: Annotated[str, Header(alias="Idempotency-Key")],
) -> APIResponse[CheckoutResponse]:
    result = await OrdersService(db).checkout(
        payload,
        idempotency_key=idempotency_key,
        user=current_user,
        guest_token=guest_token,
    )
    return APIResponse(
        data=result,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("", response_model=APIResponse[list[OrderResponse]])
async def list_my_orders(
    current_user: CurrentUser,
    db: DbSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
) -> APIResponse[list[OrderResponse]]:
    items, total, safe_page, safe_size = await OrdersService(db).list_my_orders(
        current_user.id, page=page, page_size=page_size
    )
    return APIResponse(
        data=[OrderResponse.model_validate(item) for item in items],
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=safe_page, page_size=safe_size, total_items=total
            ),
        ),
    )


@router.post(
    "/track",
    response_model=APIResponse[OrderResponse],
    dependencies=[Depends(rate_limit(scope="orders_track", max_requests=10, window_seconds=60))],
)
async def track_order(
    payload: TrackOrderRequest,
    db: DbSession,
) -> APIResponse[OrderResponse]:
    order = await OrdersService(db).track_order_public(payload)
    return APIResponse(
        data=OrderResponse.model_validate(order),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/{order_number}", response_model=APIResponse[OrderResponse])
async def get_order_detail(
    order_number: str,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[OrderResponse]:
    order = await OrdersService(db).get_order_for_user(order_number, current_user)
    return APIResponse(
        data=OrderResponse.model_validate(order),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post("/{order_number}/cancel", response_model=APIResponse[OrderResponse])
async def cancel_order(
    order_number: str,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[OrderResponse]:
    order = await OrdersService(db).cancel_order(order_number, current_user)
    return APIResponse(
        data=OrderResponse.model_validate(order),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
