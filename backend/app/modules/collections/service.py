from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import cache_delete_prefix
from app.core.exceptions import ConflictError, NotFoundError
from app.modules.collections.models import Collection
from app.modules.collections.repository import CollectionRepository
from app.modules.collections.schemas import (
    CollectionCreateRequest,
    CollectionUpdateRequest,
)
from app.utils.slug import slugify


class CollectionsService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = CollectionRepository(session)

    async def list_active(self) -> list[Collection]:
        return await self.repo.list_active()

    async def get_by_slug(self, slug: str) -> Collection:
        col = await self.repo.get_by_slug(slug)
        if col is None:
            raise NotFoundError("Collection not found.")
        return col

    async def create(self, payload: CollectionCreateRequest) -> Collection:
        slug = slugify(payload.slug or payload.title)
        if await self.repo.get_by_slug(slug) is not None:
            raise ConflictError(f"Collection slug '{slug}' already exists.")

        col = Collection(
            title=payload.title.strip(),
            slug=slug,
            subtitle=payload.subtitle,
            description=payload.description,
            hero_image_url=payload.hero_image_url,
            is_limited_drop=payload.is_limited_drop,
            starts_at=payload.starts_at,
            ends_at=payload.ends_at,
            is_active=payload.is_active,
        )
        await self.repo.create(col)
        await self.session.commit()
        await self.session.refresh(col)
        await cache_delete_prefix("collections:")
        return col

    async def update(
        self, collection_id: UUID, payload: CollectionUpdateRequest
    ) -> Collection:
        col = await self.repo.get_by_id(collection_id)
        if col is None:
            raise NotFoundError("Collection not found.")
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(col, field, value)
        await self.session.commit()
        await self.session.refresh(col)
        await cache_delete_prefix("collections:")
        return col

    async def sync_products(
        self, collection_id: UUID, product_ids: list[UUID]
    ) -> None:
        col = await self.repo.get_by_id(collection_id)
        if col is None:
            raise NotFoundError("Collection not found.")
        await self.repo.replace_products(collection_id, product_ids)
        await self.session.commit()
        await cache_delete_prefix("collections:")
