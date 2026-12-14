from typing import Annotated

from fastapi import APIRouter, Depends, Query, status

from app.core.dependencies import CurrentUser, DbSession, OptionalUser, get_guest_token
from app.core.logging import request_id_ctx
from app.core.rate_limit import rate_limit
from app.modules.bulk_orders.schemas import (
    BulkEstimateRequest,
    BulkEstimateResponse,
    BulkOrderCreateRequest,
    BulkOrderResponse,
)
from app.modules.bulk_orders.service import BulkOrdersService
from app.schemas.common import APIResponse, PaginationMeta, ResponseMeta

router = APIRouter(prefix="/bulk-orders", tags=["Bulk Orders"])


@router.post("/estimate", response_model=APIResponse[BulkEstimateResponse])
async def estimate_bulk_order(
    payload: BulkEstimateRequest,
    db: DbSession,
) -> APIResponse[BulkEstimateResponse]:
    estimate = await BulkOrdersService(db).estimate(payload)
    return APIResponse(
        data=estimate,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[BulkOrderResponse],
    dependencies=[Depends(rate_limit(scope="bulk_create", max_requests=5, window_seconds=60))],
)
async def create_bulk_order(
    payload: BulkOrderCreateRequest,
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
) -> APIResponse[BulkOrderResponse]:
    created = await BulkOrdersService(db).create_request(
        payload, user=current_user, guest_token=guest_token
    )
    return APIResponse(
        data=BulkOrderResponse.model_validate(created),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("", response_model=APIResponse[list[BulkOrderResponse]])
async def list_my_bulk_orders(
    current_user: CurrentUser,
    db: DbSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
) -> APIResponse[list[BulkOrderResponse]]:
    items, total, safe_page, safe_size = await BulkOrdersService(db).list_my_requests(
        current_user, page=page, page_size=page_size
    )
    return APIResponse(
        data=[BulkOrderResponse.model_validate(item) for item in items],
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=safe_page, page_size=safe_size, total_items=total
            ),
        ),
    )


@router.get("/{request_number}", response_model=APIResponse[BulkOrderResponse])
async def get_bulk_order(
    request_number: str,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[BulkOrderResponse]:
    req = await BulkOrdersService(db).get_request(request_number, user=current_user)
    return APIResponse(
        data=BulkOrderResponse.model_validate(req),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/{request_number}/quotes/{quote_id}/accept",
    response_model=APIResponse[BulkOrderResponse],
)
async def accept_bulk_quote(
    request_number: str,
    quote_id: str,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[BulkOrderResponse]:
    req = await BulkOrdersService(db).accept_quote(
        request_number, quote_id, user=current_user
    )
    return APIResponse(
        data=BulkOrderResponse.model_validate(req),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
