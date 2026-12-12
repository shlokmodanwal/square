from uuid import UUID

from fastapi import APIRouter, Query, status

from app.core.dependencies import CurrentUser, DbSession
from app.core.logging import request_id_ctx
from app.modules.reviews.schemas import (
    ReviewCreateRequest,
    ReviewResponse,
    ReviewUpdateRequest,
)
from app.modules.reviews.service import ReviewsService
from app.schemas.common import (
    APIResponse,
    MessageResponse,
    PaginationMeta,
    ResponseMeta,
)

router = APIRouter(tags=["Reviews"])


@router.get(
    "/products/{slug}/reviews",
    response_model=APIResponse[list[ReviewResponse]],
)
async def list_product_reviews(
    slug: str,
    db: DbSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
) -> APIResponse[list[ReviewResponse]]:
    items, total, safe_page, safe_size = await ReviewsService(
        db
    ).list_by_product_slug(slug, page=page, page_size=page_size)
    return APIResponse(
        data=[ReviewResponse.model_validate(item) for item in items],
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=safe_page, page_size=safe_size, total_items=total
            ),
        ),
    )


@router.post(
    "/products/{slug}/reviews",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[ReviewResponse],
)
async def create_product_review(
    slug: str,
    payload: ReviewCreateRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[ReviewResponse]:
    review = await ReviewsService(db).create_review(slug, current_user, payload)
    return APIResponse(
        data=ReviewResponse.model_validate(review),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch("/reviews/{review_id}", response_model=APIResponse[ReviewResponse])
async def update_review(
    review_id: UUID,
    payload: ReviewUpdateRequest,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[ReviewResponse]:
    review = await ReviewsService(db).update_review(review_id, current_user, payload)
    return APIResponse(
        data=ReviewResponse.model_validate(review),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.delete("/reviews/{review_id}", response_model=APIResponse[MessageResponse])
async def delete_review(
    review_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    await ReviewsService(db).delete_review(review_id, current_user)
    return APIResponse(
        data=MessageResponse(message="Review deleted."),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
