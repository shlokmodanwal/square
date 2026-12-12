from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.custom_designs.models import CustomDesign, CustomDesignTemplate
from app.modules.products.models import Product
from app.repositories.base import BaseRepository


class CustomDesignRepository(BaseRepository[CustomDesign]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, CustomDesign)

    async def get_detailed(self, design_id: UUID) -> CustomDesign | None:
        stmt = (
            select(CustomDesign)
            .options(
                selectinload(CustomDesign.assets),
                selectinload(CustomDesign.approvals),
            )
            .where(CustomDesign.id == design_id)
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def list_customizable_blanks(self) -> list[Product]:
        stmt = (
            select(Product)
            .options(selectinload(Product.variants))
            .where(
                Product.status == "active",
                Product.is_customizable_blank.is_(True),
            )
            .order_by(Product.created_at.desc())
        )
        return list((await self.session.execute(stmt)).scalars().all())

    async def get_templates_by_product_ids(
        self, product_ids: list[UUID]
    ) -> dict[UUID, CustomDesignTemplate]:
        if not product_ids:
            return {}
        stmt = select(CustomDesignTemplate).where(
            CustomDesignTemplate.product_id.in_(product_ids)
        )
        rows = (await self.session.execute(stmt)).scalars().all()
        return {row.product_id: row for row in rows}

    async def get_template_for_product(
        self, product_id: UUID
    ) -> CustomDesignTemplate | None:
        stmt = select(CustomDesignTemplate).where(
            CustomDesignTemplate.product_id == product_id
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def list_for_user(
        self, user_id: UUID, *, offset: int = 0, limit: int = 20
    ) -> tuple[list[CustomDesign], int]:
        base = select(CustomDesign).where(CustomDesign.user_id == user_id)
        total = int(
            (
                await self.session.execute(
                    select(func.count()).select_from(base.subquery())
                )
            ).scalar_one()
        )
        rows = list(
            (
                await self.session.execute(
                    base.options(
                        selectinload(CustomDesign.assets),
                        selectinload(CustomDesign.approvals),
                    )
                    .order_by(CustomDesign.updated_at.desc())
                    .offset(offset)
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return rows, total

    async def list_review_queue(
        self,
        *,
        status_filter: str | None = "pending_review",
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[list[CustomDesign], int]:
        base = select(CustomDesign)
        if status_filter:
            base = base.where(CustomDesign.approval_status == status_filter)
        total = int(
            (
                await self.session.execute(
                    select(func.count()).select_from(base.subquery())
                )
            ).scalar_one()
        )
        rows = list(
            (
                await self.session.execute(
                    base.options(
                        selectinload(CustomDesign.assets),
                        selectinload(CustomDesign.approvals),
                    )
                    .order_by(CustomDesign.created_at.asc())
                    .offset(offset)
                    .limit(limit)
                )
            )
            .scalars()
            .all()
        )
        return rows, total
