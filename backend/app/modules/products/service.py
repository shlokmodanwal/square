from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import cache_delete_prefix, cache_get_json, cache_set_json
from app.core.exceptions import ConflictError, NotFoundError
from app.modules.categories.repository import CategoryRepository
from app.modules.inventory.models import InventoryLevel, InventoryMovement
from app.modules.products.models import Product, ProductImage, ProductVariant
from app.modules.products.repository import ProductRepository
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
from app.utils.pagination import clamp_pagination
from app.utils.slug import slugify


class ProductsService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = ProductRepository(session)
        self.categories = CategoryRepository(session)

    async def _hydrate_products(self, products: list[Product]) -> list[ProductResponse]:
        all_variant_ids = [v.id for p in products for v in p.variants]
        stock_map = await self.repo.get_available_stock_map(all_variant_ids)

        responses: list[ProductResponse] = []
        for product in products:
            variant_dtos = [
                ProductVariantResponse(
                    id=v.id,
                    sku=v.sku,
                    size=v.size,
                    color_name=v.color_name,
                    color_hex=v.color_hex,
                    price_override_paise=v.price_override_paise,
                    weight_grams=v.weight_grams,
                    is_active=v.is_active,
                    available_quantity=stock_map.get(v.id, 0),
                )
                for v in product.variants
            ]
            image_dtos = [
                ProductImageResponse.model_validate(img)
                for img in sorted(product.images, key=lambda i: i.sort_order)
            ]
            responses.append(
                ProductResponse(
                    id=product.id,
                    category_id=product.category_id,
                    college_drop_id=product.college_drop_id,
                    title=product.title,
                    slug=product.slug,
                    sku_prefix=product.sku_prefix,
                    description=product.description,
                    fabric_gsm=product.fabric_gsm,
                    fit_type=product.fit_type,
                    base_price_paise=product.base_price_paise,
                    compare_at_price_paise=product.compare_at_price_paise,
                    is_customizable_blank=product.is_customizable_blank,
                    status=product.status,
                    avg_rating=product.avg_rating,
                    review_count=product.review_count,
                    variants=variant_dtos,
                    images=image_dtos,
                )
            )
        return responses

    async def list_catalogue(
        self,
        *,
        q: str | None = None,
        category: str | None = None,
        collection: str | None = None,
        college_drop: str | None = None,
        size: str | None = None,
        color: str | None = None,
        fit: str | None = None,
        min_price: int | None = None,
        max_price: int | None = None,
        customizable_only: bool = False,
        status: str | None = "active",
        sort: str = "newest",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[ProductResponse], int, int, int]:
        bounds = clamp_pagination(page, page_size)
        items, total = await self.repo.list_catalogue(
            q=q,
            category_slug=category,
            collection_slug=collection,
            college_drop_slug=college_drop,
            size=size,
            color=color,
            fit=fit,
            min_price=min_price,
            max_price=max_price,
            customizable_only=customizable_only,
            status=status,
            sort=sort,
            offset=bounds.offset,
            limit=bounds.page_size,
        )
        hydrated = await self._hydrate_products(items)
        return hydrated, total, bounds.page, bounds.page_size

    async def get_by_slug(self, slug: str) -> ProductResponse:
        cache_key = f"products:slug:{slug}"
        cached = await cache_get_json(cache_key)
        if isinstance(cached, dict):
            return ProductResponse.model_validate(cached)

        product = await self.repo.get_by_slug(slug)
        if product is None or product.status != "active":
            raise NotFoundError("Product not found.")
        dto = (await self._hydrate_products([product]))[0]
        await cache_set_json(cache_key, dto.model_dump(mode="json"), ttl_seconds=120)
        return dto

    async def get_related(self, slug: str) -> list[ProductResponse]:
        product = await self.repo.get_by_slug(slug)
        if product is None or product.status != "active":
            raise NotFoundError("Product not found.")
        related = await self.repo.list_related(product)
        return await self._hydrate_products(related)

    async def create_product(
        self, payload: ProductCreateRequest, *, actor_id: UUID | None = None
    ) -> ProductResponse:
        if await self.categories.get_by_id(payload.category_id) is None:
            raise NotFoundError("Category not found.")

        slug = slugify(payload.slug or payload.title)
        if await self.repo.get_by_slug(slug) is not None:
            raise ConflictError(f"Product slug '{slug}' already exists.")

        sku_prefix = payload.sku_prefix.strip().upper()
        if await self.repo.get_by_sku_prefix(sku_prefix) is not None:
            raise ConflictError(f"SKU prefix '{sku_prefix}' already exists.")

        product = Product(
            category_id=payload.category_id,
            college_drop_id=payload.college_drop_id,
            title=payload.title.strip(),
            slug=slug,
            sku_prefix=sku_prefix,
            description=payload.description.strip(),
            fabric_gsm=payload.fabric_gsm,
            fit_type=payload.fit_type,
            base_price_paise=payload.base_price_paise,
            compare_at_price_paise=payload.compare_at_price_paise,
            is_customizable_blank=payload.is_customizable_blank,
            status=payload.status,
        )
        self.session.add(product)
        await self.session.flush()

        for v_in in payload.variants:
            await self._attach_variant(product.id, v_in, actor_id=actor_id)

        await self.session.commit()
        created = await self.repo.get_by_slug(product.slug)
        assert created is not None
        await cache_delete_prefix("products:")
        return (await self._hydrate_products([created]))[0]

    async def update_product(
        self, product_id: UUID, payload: ProductUpdateRequest
    ) -> ProductResponse:
        product = await self.repo.get_by_id(product_id)
        if product is None:
            raise NotFoundError("Product not found.")

        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(product, field, value)

        await self.session.commit()
        updated = await self.repo.get_by_slug(product.slug)
        assert updated is not None
        await cache_delete_prefix("products:")
        return (await self._hydrate_products([updated]))[0]

    async def archive_product(self, product_id: UUID) -> None:
        product = await self.repo.get_by_id(product_id)
        if product is None:
            raise NotFoundError("Product not found.")
        product.status = "archived"
        await self.session.commit()
        await cache_delete_prefix("products:")

    async def add_variant(
        self,
        product_id: UUID,
        payload: ProductVariantCreate,
        *,
        actor_id: UUID | None = None,
    ) -> ProductVariantResponse:
        product = await self.repo.get_by_id(product_id)
        if product is None:
            raise NotFoundError("Product not found.")

        variant = await self._attach_variant(product.id, payload, actor_id=actor_id)
        await self.session.commit()
        await self.session.refresh(variant)
        await cache_delete_prefix("products:")
        return ProductVariantResponse(
            id=variant.id,
            sku=variant.sku,
            size=variant.size,
            color_name=variant.color_name,
            color_hex=variant.color_hex,
            price_override_paise=variant.price_override_paise,
            weight_grams=variant.weight_grams,
            is_active=variant.is_active,
            available_quantity=payload.initial_stock,
        )

    async def update_variant(
        self, product_id: UUID, variant_id: UUID, payload: ProductVariantUpdate
    ) -> ProductVariantResponse:
        variant = await self.repo.get_variant_by_id(variant_id)
        if variant is None or variant.product_id != product_id:
            raise NotFoundError("Product variant not found.")

        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(variant, field, value)

        await self.session.commit()
        await self.session.refresh(variant)
        stock_map = await self.repo.get_available_stock_map([variant.id])
        await cache_delete_prefix("products:")
        return ProductVariantResponse(
            id=variant.id,
            sku=variant.sku,
            size=variant.size,
            color_name=variant.color_name,
            color_hex=variant.color_hex,
            price_override_paise=variant.price_override_paise,
            weight_grams=variant.weight_grams,
            is_active=variant.is_active,
            available_quantity=stock_map.get(variant.id, 0),
        )

    async def add_image(
        self, product_id: UUID, payload: ProductImageCreate
    ) -> ProductImage:
        product = await self.repo.get_by_id(product_id)
        if product is None:
            raise NotFoundError("Product not found.")
        img = ProductImage(
            product_id=product.id,
            variant_color=payload.variant_color,
            cloudinary_public_id=payload.cloudinary_public_id,
            url=payload.url,
            alt_text=payload.alt_text,
            sort_order=payload.sort_order,
            is_primary=payload.is_primary,
        )
        self.session.add(img)
        await self.session.commit()
        await self.session.refresh(img)
        await cache_delete_prefix("products:")
        return img

    async def delete_image(self, product_id: UUID, image_id: UUID) -> None:
        img = await self.repo.get_image_by_id(product_id, image_id)
        if img is None:
            raise NotFoundError("Product image not found.")
        await self.session.delete(img)
        await self.session.commit()
        await cache_delete_prefix("products:")

    async def _attach_variant(
        self,
        product_id: UUID,
        payload: ProductVariantCreate,
        *,
        actor_id: UUID | None,
    ) -> ProductVariant:
        sku = payload.sku.strip().upper()
        if await self.repo.get_variant_by_sku(sku) is not None:
            raise ConflictError(f"Variant SKU '{sku}' already exists.")

        variant = ProductVariant(
            product_id=product_id,
            sku=sku,
            size=payload.size.strip().upper(),
            color_name=payload.color_name.strip(),
            color_hex=payload.color_hex.upper(),
            price_override_paise=payload.price_override_paise,
            weight_grams=payload.weight_grams,
            is_active=payload.is_active,
        )
        self.session.add(variant)
        await self.session.flush()

        self.session.add(
            InventoryLevel(
                variant_id=variant.id,
                quantity_on_hand=payload.initial_stock,
                quantity_reserved=0,
            )
        )
        if payload.initial_stock > 0:
            self.session.add(
                InventoryMovement(
                    variant_id=variant.id,
                    delta=payload.initial_stock,
                    reason="restock",
                    actor_id=actor_id,
                    notes="Initial variant stock",
                )
            )
        return variant
