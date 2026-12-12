from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.dependencies import DbSession, UserRole, require_roles
from app.core.logging import request_id_ctx
from app.modules.categories.schemas import (
    CategoryCreateRequest,
    CategoryResponse,
    CategoryUpdateRequest,
)
from app.modules.categories.service import CategoriesService
from app.schemas.common import APIResponse, MessageResponse, ResponseMeta

router = APIRouter(prefix="/categories", tags=["Categories"])
_admin_only = Depends(require_roles(UserRole.ADMIN, UserRole.SUPER_ADMIN))


@router.get("", response_model=APIResponse[list[dict[str, object]]])
async def list_category_tree(db: DbSession) -> APIResponse[list[dict[str, object]]]:
    tree = await CategoriesService(db).get_active_tree()
    return APIResponse(
        data=tree,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/{slug}", response_model=APIResponse[CategoryResponse])
async def get_category(slug: str, db: DbSession) -> APIResponse[CategoryResponse]:
    cat = await CategoriesService(db).get_by_slug(slug)
    return APIResponse(
        data=CategoryResponse.model_validate(cat),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[CategoryResponse],
    dependencies=[_admin_only],
)
async def create_category(
    payload: CategoryCreateRequest,
    db: DbSession,
) -> APIResponse[CategoryResponse]:
    cat = await CategoriesService(db).create(payload)
    return APIResponse(
        data=CategoryResponse.model_validate(cat),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch(
    "/{category_id}",
    response_model=APIResponse[CategoryResponse],
    dependencies=[_admin_only],
)
async def update_category(
    category_id: UUID,
    payload: CategoryUpdateRequest,
    db: DbSession,
) -> APIResponse[CategoryResponse]:
    cat = await CategoriesService(db).update(category_id, payload)
    return APIResponse(
        data=CategoryResponse.model_validate(cat),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.delete(
    "/{category_id}",
    response_model=APIResponse[MessageResponse],
    dependencies=[_admin_only],
)
async def delete_category(
    category_id: UUID,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    await CategoriesService(db).delete(category_id)
    return APIResponse(
        data=MessageResponse(message="Category deleted."),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
