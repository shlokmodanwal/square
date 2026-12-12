from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query

from app.core.dependencies import DbSession, UserRole, require_roles
from app.core.logging import request_id_ctx
from app.modules.inventory.repository import InventoryRepository
from app.modules.inventory.schemas import (
    InventoryAdjustRequest,
    InventoryItemResponse,
    InventoryMovementResponse,
    InventoryThresholdUpdate,
)
from app.modules.inventory.service import InventoryService
from app.modules.users.models import User
from app.schemas.common import (
    APIResponse,
    MessageResponse,
    PaginationMeta,
    ResponseMeta,
)
from app.utils.pagination import clamp_pagination

router = APIRouter(prefix="/inventory", tags=["Inventory"])
_admin_only = Depends(require_roles(UserRole.ADMIN, UserRole.SUPER_ADMIN))


@router.get(
    "",
    response_model=APIResponse[list[InventoryItemResponse]],
    dependencies=[_admin_only],
)
async def list_inventory(
    db: DbSession,
    q: str | None = None,
    low_stock_only: bool = False,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> APIResponse[list[InventoryItemResponse]]:
    items, total, safe_page, safe_size = await InventoryService(db).list_inventory(
        q=q,
        low_stock_only=low_stock_only,
        page=page,
        page_size=page_size,
    )
    return APIResponse(
        data=items,
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=safe_page, page_size=safe_size, total_items=total
            ),
        ),
    )


@router.get(
    "/{variant_id}/movements",
    response_model=APIResponse[list[InventoryMovementResponse]],
    dependencies=[_admin_only],
)
async def list_inventory_movements(
    variant_id: UUID,
    db: DbSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=50, ge=1, le=100),
) -> APIResponse[list[InventoryMovementResponse]]:
    bounds = clamp_pagination(page, page_size)
    rows, total = await InventoryRepository(db).list_movements(
        variant_id, offset=bounds.offset, limit=bounds.page_size
    )
    return APIResponse(
        data=[InventoryMovementResponse.model_validate(row) for row in rows],
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=bounds.page, page_size=bounds.page_size, total_items=total
            ),
        ),
    )


@router.post(
    "/{variant_id}/adjust",
    response_model=APIResponse[MessageResponse],
)
async def adjust_inventory(
    variant_id: UUID,
    payload: InventoryAdjustRequest,
    db: DbSession,
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN, UserRole.SUPER_ADMIN))],
) -> APIResponse[MessageResponse]:
    level = await InventoryService(db).adjust_stock(
        variant_id, payload, actor_id=admin_user.id
    )
    msg = (
        f"Stock adjusted. On hand: {level.quantity_on_hand}, "
        f"reserved: {level.quantity_reserved}."
    )
    return APIResponse(
        data=MessageResponse(message=msg),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch(
    "/{variant_id}/threshold",
    response_model=APIResponse[MessageResponse],
    dependencies=[_admin_only],
)
async def update_inventory_threshold(
    variant_id: UUID,
    payload: InventoryThresholdUpdate,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    level = await InventoryService(db).update_threshold(
        variant_id, payload.low_stock_threshold
    )
    return APIResponse(
        data=MessageResponse(
            message=f"Low-stock threshold updated to {level.low_stock_threshold}."
        ),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
