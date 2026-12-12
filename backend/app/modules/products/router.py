from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.dependencies import DbSession, UserRole, require_roles
from app.core.logging import request_id_ctx
from app.modules.products.schemas import (
    ProductCreateRequest,
    ProductImageCreate,
    ProductImageResponse,
    ProductResponse,
    ProductUpdateRequest,
    ProductVariantCreate,
    ProductVariantResponse,
    ProductVariantUpdate,
)
from app.modules.products.service import ProductsService
from app.modules.users.models import User
from app.schemas.common import (
    APIResponse,
    MessageResponse,
    PaginationMeta,
    ResponseMeta,
)

router = APIRouter(prefix="/products", tags=["Products"])
_admin_only = Depends(require_roles(UserRole.ADMIN, UserRole.SUPER_ADMIN))


@router.get("", response_model=APIResponse[list[ProductResponse]])
async def list_products(
    db: DbSession,
    q: str | None = None,
    category: str | None = None,
    collection: str | None = None,
    college_drop: str | None = None,
    size: str | None = None,
    color: str | None = None,
    fit: str | None = None,
    min_price: int | None = Query(default=None, ge=0),
    max_price: int | None = Query(default=None, ge=0),
    customizable_only: bool = False,
    sort: str = "newest",
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> APIResponse[list[ProductResponse]]:
    items, total, safe_page, safe_size = await ProductsService(db).list_catalogue(
        q=q,
        category=category,
        collection=collection,
        college_drop=college_drop,
        size=size,
        color=color,
        fit=fit,
        min_price=min_price,
        max_price=max_price,
        customizable_only=customizable_only,
        sort=sort,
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


@router.get("/{slug}", response_model=APIResponse[ProductResponse])
async def get_product_detail(
    slug: str, db: DbSession
) -> APIResponse[ProductResponse]:
    product = await ProductsService(db).get_by_slug(slug)
    return APIResponse(
        data=product,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/{slug}/related", response_model=APIResponse[list[ProductResponse]])
async def get_related_products(
    slug: str, db: DbSession
) -> APIResponse[list[ProductResponse]]:
    items = await ProductsService(db).get_related(slug)
    return APIResponse(
        data=items,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[ProductResponse],
)
async def create_product(
    payload: ProductCreateRequest,
    db: DbSession,
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN, UserRole.SUPER_ADMIN))],
) -> APIResponse[ProductResponse]:
    created = await ProductsService(db).create_product(payload, actor_id=admin_user.id)
    return APIResponse(
        data=created,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch(
    "/{product_id}",
    response_model=APIResponse[ProductResponse],
    dependencies=[_admin_only],
)
async def update_product(
    product_id: UUID,
    payload: ProductUpdateRequest,
    db: DbSession,
) -> APIResponse[ProductResponse]:
    updated = await ProductsService(db).update_product(product_id, payload)
    return APIResponse(
        data=updated,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.delete(
    "/{product_id}",
    response_model=APIResponse[MessageResponse],
    dependencies=[_admin_only],
)
async def archive_product(
    product_id: UUID,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    await ProductsService(db).archive_product(product_id)
    return APIResponse(
        data=MessageResponse(message="Product archived."),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/{product_id}/variants",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[ProductVariantResponse],
)
async def add_product_variant(
    product_id: UUID,
    payload: ProductVariantCreate,
    db: DbSession,
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN, UserRole.SUPER_ADMIN))],
) -> APIResponse[ProductVariantResponse]:
    variant = await ProductsService(db).add_variant(
        product_id, payload, actor_id=admin_user.id
    )
    return APIResponse(
        data=variant,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch(
    "/{product_id}/variants/{variant_id}",
    response_model=APIResponse[ProductVariantResponse],
    dependencies=[_admin_only],
)
async def update_product_variant(
    product_id: UUID,
    variant_id: UUID,
    payload: ProductVariantUpdate,
    db: DbSession,
) -> APIResponse[ProductVariantResponse]:
    variant = await ProductsService(db).update_variant(product_id, variant_id, payload)
    return APIResponse(
        data=variant,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/{product_id}/images",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[ProductImageResponse],
    dependencies=[_admin_only],
)
async def add_product_image(
    product_id: UUID,
    payload: ProductImageCreate,
    db: DbSession,
) -> APIResponse[ProductImageResponse]:
    img = await ProductsService(db).add_image(product_id, payload)
    return APIResponse(
        data=ProductImageResponse.model_validate(img),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.delete(
    "/{product_id}/images/{image_id}",
    response_model=APIResponse[MessageResponse],
    dependencies=[_admin_only],
)
async def delete_product_image(
    product_id: UUID,
    image_id: UUID,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    await ProductsService(db).delete_image(product_id, image_id)
    return APIResponse(
        data=MessageResponse(message="Product image removed."),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
