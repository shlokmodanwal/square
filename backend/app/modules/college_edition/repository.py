from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.college_edition.models import College, CollegeEditionDrop
from app.repositories.base import BaseRepository


class CollegeRepository(BaseRepository[College]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, College)

    async def get_by_slug(self, slug: str) -> College | None:
        stmt = (
            select(College)
            .options(selectinload(College.drops))
            .where(College.slug == slug)
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_by_short_code(self, short_code: str) -> College | None:
        stmt = select(College).where(College.short_code == short_code.upper())
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def list_colleges(
        self,
        *,
        q: str | None = None,
        city: str | None = None,
        state: str | None = None,
    ) -> list[College]:
        stmt = select(College).where(College.is_verified.is_(True))
        if q:
            pattern = f"%{q.strip()}%"
            stmt = stmt.where(
                College.name.ilike(pattern) | College.short_code.ilike(pattern)
            )
        if city:
            stmt = stmt.where(College.city.ilike(city.strip()))
        if state:
            stmt = stmt.where(College.state.ilike(state.strip()))
        stmt = stmt.order_by(College.name.asc())
        return list((await self.session.execute(stmt)).scalars().all())


class CollegeDropRepository(BaseRepository[CollegeEditionDrop]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, CollegeEditionDrop)

    async def get_by_slug(self, slug: str) -> CollegeEditionDrop | None:
        stmt = select(CollegeEditionDrop).where(CollegeEditionDrop.slug == slug)
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def list_active_drops(self) -> list[CollegeEditionDrop]:
        stmt = (
            select(CollegeEditionDrop)
            .where(CollegeEditionDrop.is_active.is_(True))
            .order_by(CollegeEditionDrop.created_at.desc())
        )
        return list((await self.session.execute(stmt)).scalars().all())
