from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ConflictError, NotFoundError
from app.modules.college_edition.models import College, CollegeEditionDrop
from app.modules.college_edition.repository import (
    CollegeDropRepository,
    CollegeRepository,
)
from app.modules.college_edition.schemas import (
    CollegeCreateRequest,
    CollegeDropCreateRequest,
    CollegeDropUpdateRequest,
)
from app.utils.slug import slugify


class CollegeEditionService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.colleges = CollegeRepository(session)
        self.drops = CollegeDropRepository(session)

    async def list_colleges(
        self, *, q: str | None = None, city: str | None = None, state: str | None = None
    ) -> list[College]:
        return await self.colleges.list_colleges(q=q, city=city, state=state)

    async def get_college_by_slug(self, slug: str) -> College:
        college = await self.colleges.get_by_slug(slug)
        if college is None:
            raise NotFoundError("College not found.")
        return college

    async def create_college(self, payload: CollegeCreateRequest) -> College:
        code = payload.short_code.strip().upper()
        slug = slugify(payload.slug or payload.name)

        if await self.colleges.get_by_short_code(code) is not None:
            raise ConflictError(f"College short code '{code}' already exists.")
        if await self.colleges.get_by_slug(slug) is not None:
            raise ConflictError(f"College slug '{slug}' already exists.")

        college = College(
            name=payload.name.strip(),
            short_code=code,
            slug=slug,
            city=payload.city.strip(),
            state=payload.state.strip(),
            crest_image_url=payload.crest_image_url,
            accent_hex=payload.accent_hex,
            is_verified=payload.is_verified,
        )
        await self.colleges.create(college)
        await self.session.commit()
        await self.session.refresh(college)
        return college

    async def list_active_drops(self) -> list[CollegeEditionDrop]:
        return await self.drops.list_active_drops()

    async def get_drop_by_slug(self, slug: str) -> CollegeEditionDrop:
        drop = await self.drops.get_by_slug(slug)
        if drop is None:
            raise NotFoundError("College edition drop not found.")
        return drop

    async def create_drop(
        self, payload: CollegeDropCreateRequest
    ) -> CollegeEditionDrop:
        if await self.colleges.get_by_id(payload.college_id) is None:
            raise NotFoundError("College not found.")

        slug = slugify(payload.slug or payload.title)
        if await self.drops.get_by_slug(slug) is not None:
            raise ConflictError(f"Drop slug '{slug}' already exists.")

        drop = CollegeEditionDrop(
            college_id=payload.college_id,
            title=payload.title.strip(),
            slug=slug,
            batch_year=payload.batch_year,
            banner_url=payload.banner_url,
            drop_starts_at=payload.drop_starts_at,
            drop_ends_at=payload.drop_ends_at,
            is_active=payload.is_active,
        )
        await self.drops.create(drop)
        await self.session.commit()
        await self.session.refresh(drop)
        return drop

    async def update_drop(
        self, drop_id: UUID, payload: CollegeDropUpdateRequest
    ) -> CollegeEditionDrop:
        drop = await self.drops.get_by_id(drop_id)
        if drop is None:
            raise NotFoundError("College edition drop not found.")
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(drop, field, value)
        await self.session.commit()
        await self.session.refresh(drop)
        return drop
