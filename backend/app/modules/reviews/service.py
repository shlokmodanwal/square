from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import cache_delete_prefix
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError
from app.modules.products.repository import ProductRepository
from app.modules.reviews.models import Review
from app.modules.reviews.repository import ReviewRepository
from app.modules.reviews.schemas import ReviewCreateRequest, ReviewUpdateRequest
from app.modules.users.models import User
from app.utils.pagination import clamp_pagination


class ReviewsService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = ReviewRepository(session)
        self.products = ProductRepository(session)

    async def list_by_product_slug(
        self, slug: str, *, page: int = 1, page_size: int = 20
    ) -> tuple[list[Review], int, int, int]:
        product = await self.products.get_by_slug(slug)
        if product is None:
            raise NotFoundError("Product not found.")
        bounds = clamp_pagination(page, page_size)
        items, total = await self.repo.list_for_product(
            product.id, offset=bounds.offset, limit=bounds.page_size
        )
        return items, total, bounds.page, bounds.page_size

    async def create_review(
        self, slug: str, user: User, payload: ReviewCreateRequest
    ) -> Review:
        product = await self.products.get_by_slug(slug)
        if product is None:
            raise NotFoundError("Product not found.")

        if await self.repo.get_by_user_and_product(user.id, product.id) is not None:
            raise ConflictError("You have already reviewed this product.")

        order_item_id = await self.repo.find_verified_order_item_id(
            user.id, product.id
        )
        review = Review(
            product_id=product.id,
            user_id=user.id,
            order_item_id=order_item_id,
            rating=payload.rating,
            title=payload.title.strip() if payload.title else None,
            body=payload.body.strip() if payload.body else None,
            is_verified_purchase=order_item_id is not None,
        )
        await self.repo.create(review)
        await self._sync_product_rating(product.id)
        await self.session.commit()
        await self.session.refresh(review)
        await cache_delete_prefix("products:")
        return review

    async def update_review(
        self, review_id: UUID, user: User, payload: ReviewUpdateRequest
    ) -> Review:
        review = await self.repo.get_by_id(review_id)
        if review is None:
            raise NotFoundError("Review not found.")
        if review.user_id != user.id:
            raise ForbiddenError("You can only edit your own review.")

        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(review, field, value)

        await self.session.flush()
        await self._sync_product_rating(review.product_id)
        await self.session.commit()
        await self.session.refresh(review)
        await cache_delete_prefix("products:")
        return review

    async def delete_review(self, review_id: UUID, user: User) -> None:
        review = await self.repo.get_by_id(review_id)
        if review is None:
            raise NotFoundError("Review not found.")
        if review.user_id != user.id and user.role not in ("admin", "super_admin"):
            raise ForbiddenError("You do not have permission to delete this review.")

        product_id = review.product_id
        await self.repo.delete(review)
        await self._sync_product_rating(product_id)
        await self.session.commit()
        await cache_delete_prefix("products:")

    async def _sync_product_rating(self, product_id: UUID) -> None:
        product = await self.products.get_by_id(product_id)
        if product is None:
            return
        avg_rating, count = await self.repo.compute_product_rating_stats(product_id)
        product.avg_rating = avg_rating
        product.review_count = count
