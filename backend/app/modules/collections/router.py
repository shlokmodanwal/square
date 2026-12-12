from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.dependencies import DbSession, UserRole, require_roles
from app.core.logging import request_id_ctx
from app.modules.collections.schemas import (
    CollectionCreateRequest,
    CollectionProductsSyncRequest,
    CollectionResponse,
    CollectionUpdateRequest,
)
from app.modules.collections.service import CollectionsService
from app.schemas.common import APIResponse, MessageResponse, ResponseMeta

router = APIRouter(prefix="/collections", tags=["Collections"])
_admin_only = Depends(require_roles(UserRole.ADMIN, UserRole.SUPER_ADMIN))


@router.get("", response_model=APIResponse[list[CollectionResponse]])
async def list_collections(db: DbSession) -> APIResponse[list[CollectionResponse]]:
    items = await CollectionsService(db).list_active()
    return APIResponse(
        data=[CollectionResponse.model_validate(item) for item in items],
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/{slug}", response_model=APIResponse[CollectionResponse])
async def get_collection(slug: str, db: DbSession) -> APIResponse[CollectionResponse]:
    col = await CollectionsService(db).get_by_slug(slug)
    return APIResponse(
        data=CollectionResponse.model_validate(col),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[CollectionResponse],
    dependencies=[_admin_only],
)
async def create_collection(
    payload: CollectionCreateRequest,
    db: DbSession,
) -> APIResponse[CollectionResponse]:
    col = await CollectionsService(db).create(payload)
    return APIResponse(
        data=CollectionResponse.model_validate(col),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch(
    "/{collection_id}",
    response_model=APIResponse[CollectionResponse],
    dependencies=[_admin_only],
)
async def update_collection(
    collection_id: UUID,
    payload: CollectionUpdateRequest,
    db: DbSession,
) -> APIResponse[CollectionResponse]:
    col = await CollectionsService(db).update(collection_id, payload)
    return APIResponse(
        data=CollectionResponse.model_validate(col),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.put(
    "/{collection_id}/products",
    response_model=APIResponse[MessageResponse],
    dependencies=[_admin_only],
)
async def sync_collection_products(
    collection_id: UUID,
    payload: CollectionProductsSyncRequest,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    await CollectionsService(db).sync_products(collection_id, payload.product_ids)
    return APIResponse(
        data=MessageResponse(message="Collection products synchronized."),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
