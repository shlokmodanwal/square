from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.base import Base


class BaseRepository[ModelT: Base]:
    """Generic async SQLAlchemy 2.0 repository with common CRUD & row-locking."""

    def __init__(self, session: AsyncSession, model: type[ModelT]) -> None:
        self.session = session
        self.model = model

    async def get_by_id(self, entity_id: UUID) -> ModelT | None:
        return await self.session.get(self.model, entity_id)

    async def get_for_update(self, entity_id: UUID) -> ModelT | None:
        stmt = select(self.model).where(self.model.id == entity_id).with_for_update()  # type: ignore[attr-defined]
        result = await self.session.execute(stmt)
        return result.scalar_one_or_none()

    async def create(self, instance: ModelT) -> ModelT:
        self.session.add(instance)
        await self.session.flush()
        await self.session.refresh(instance)
        return instance

    async def delete(self, instance: ModelT) -> None:
        await self.session.delete(instance)
        await self.session.flush()

    async def list_paginated(
        self,
        *,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[ModelT], int]:
        offset = max(0, (page - 1) * page_size)
        count_stmt = select(func.count()).select_from(self.model)
        total = int((await self.session.execute(count_stmt)).scalar_one())

        items_stmt = select(self.model).offset(offset).limit(page_size)
        items = list((await self.session.execute(items_stmt)).scalars().all())
        return items, total
