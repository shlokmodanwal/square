from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.modules.categories.models import Category
from app.modules.collections.models import Collection, ProductCollection
from app.modules.college_edition.models import CollegeEditionDrop
from app.modules.inventory.models import InventoryLevel
from app.modules.products.models import Product, ProductImage, ProductVariant
from app.repositories.base import BaseRepository


class ProductRepository(BaseRepository[Product]):
    def __init__(self, session: AsyncSession) -> None:
        super().__init__(session, Product)

    async def get_by_slug(self, slug: str) -> Product | None:
        stmt = (
            select(Product)
            .options(selectinload(Product.variants), selectinload(Product.images))
            .where(Product.slug == slug)
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_by_sku_prefix(self, sku_prefix: str) -> Product | None:
        stmt = select(Product).where(Product.sku_prefix == sku_prefix.upper())
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_variant_by_id(self, variant_id: UUID) -> ProductVariant | None:
        return await self.session.get(ProductVariant, variant_id)

    async def get_variant_by_sku(self, sku: str) -> ProductVariant | None:
        stmt = select(ProductVariant).where(ProductVariant.sku == sku.upper())
        return (await self.session.execute(stmt)).scalar_one_or_none()

    async def get_available_stock_map(
        self, variant_ids: list[UUID]
    ) -> dict[UUID, int]:
        if not variant_ids:
            return {}
        stmt = select(
            InventoryLevel.variant_id,
            (InventoryLevel.quantity_on_hand - InventoryLevel.quantity_reserved),
        ).where(InventoryLevel.variant_id.in_(variant_ids))
        rows = (await self.session.execute(stmt)).all()
        return {variant_id: max(0, int(avail)) for variant_id, avail in rows}

    async def list_catalogue(
        self,
        *,
        q: str | None = None,
        category_slug: str | None = None,
        collection_slug: str | None = None,
        college_drop_slug: str | None = None,
        size: str | None = None,
        color: str | None = None,
        fit: str | None = None,
        min_price: int | None = None,
        max_price: int | None = None,
        customizable_only: bool = False,
        status: str | None = "active",
        sort: str = "newest",
        offset: int = 0,
        limit: int = 20,
    ) -> tuple[list[Product], int]:
        stmt = select(Product)
        if status is not None and status != "all":
            stmt = stmt.where(Product.status == status)

        if q:
            pattern = f"%{q.strip()}%"
            stmt = stmt.where(
                Product.title.ilike(pattern) | Product.description.ilike(pattern)
            )
        if category_slug:
            stmt = stmt.join(Category, Category.id == Product.category_id).where(
                Category.slug == category_slug
            )
        if collection_slug:
            stmt = (
                stmt.join(
                    ProductCollection, ProductCollection.product_id == Product.id
                )
                .join(Collection, Collection.id == ProductCollection.collection_id)
                .where(Collection.slug == collection_slug)
            )
        if college_drop_slug:
            stmt = stmt.join(
                CollegeEditionDrop,
                CollegeEditionDrop.id == Product.college_drop_id,
            ).where(CollegeEditionDrop.slug == college_drop_slug)
        if fit:
            stmt = stmt.where(Product.fit_type == fit)
        if min_price is not None:
            stmt = stmt.where(Product.base_price_paise >= min_price)
        if max_price is not None:
            stmt = stmt.where(Product.base_price_paise <= max_price)
        if customizable_only:
            stmt = stmt.where(Product.is_customizable_blank.is_(True))
        if size or color:
            variant_subq = select(ProductVariant.product_id).where(
                ProductVariant.is_active.is_(True)
            )
            if size:
                variant_subq = variant_subq.where(ProductVariant.size == size.upper())
            if color:
                variant_subq = variant_subq.where(
                    ProductVariant.color_name.ilike(color.strip())
                )
            stmt = stmt.where(Product.id.in_(variant_subq))

        count_stmt = select(func.count()).select_from(stmt.subquery())
        total = int((await self.session.execute(count_stmt)).scalar_one())

        if sort == "price_asc":
            stmt = stmt.order_by(Product.base_price_paise.asc())
        elif sort == "price_desc":
            stmt = stmt.order_by(Product.base_price_paise.desc())
        elif sort == "rating":
            stmt = stmt.order_by(Product.avg_rating.desc(), Product.review_count.desc())
        else:
            stmt = stmt.order_by(Product.created_at.desc())

        stmt = (
            stmt.options(selectinload(Product.variants), selectinload(Product.images))
            .offset(offset)
            .limit(limit)
        )
        items = list((await self.session.execute(stmt)).scalars().all())
        return items, total

    async def list_related(self, product: Product, limit: int = 4) -> list[Product]:
        stmt = (
            select(Product)
            .options(selectinload(Product.variants), selectinload(Product.images))
            .where(
                Product.status == "active",
                Product.category_id == product.category_id,
                Product.id != product.id,
            )
            .order_by(Product.created_at.desc())
            .limit(limit)
        )
        return list((await self.session.execute(stmt)).scalars().all())

    async def get_image_by_id(
        self, product_id: UUID, image_id: UUID
    ) -> ProductImage | None:
        stmt = select(ProductImage).where(
            ProductImage.id == image_id,
            ProductImage.product_id == product_id,
        )
        return (await self.session.execute(stmt)).scalar_one_or_none()
