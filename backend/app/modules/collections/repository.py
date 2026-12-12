from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.modules.collections.models import Collection, ProductCollection
from app.repositories.base import BaseRepository


class CollectionRepository(BaseRepository[Collection]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, Collection)

    async def get_by_slug(self, slug: str) -> Collection | None:
        stmt = select(Collection).where(Collection.slug == slug)
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def list_active(self) -> list[Collection]:
        stmt = (
            select(Collection)
            .where(Collection.is_active.is_(True))
            .order_by(Collection.is_limited_drop.desc(), Collection.created_at.desc())
        )
        return list((await self.session.execute(stmt)).scalars().all())

    async def replace_products(
        self, collection_id: UUID, product_ids: list[UUID]
    ) -> None:
        await self.session.execute(
            delete(ProductCollection).where(
                ProductCollection.collection_id == collection_id
            )
        )
        for idx, product_id in enumerate(product_ids):
            self.session.add(
                ProductCollection(
                    product_id=product_id,
                    collection_id=collection_id,
                    sort_order=idx,
                )
            )
        await self.session.flush()
