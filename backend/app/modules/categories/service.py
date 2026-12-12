from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import cache_delete_prefix, cache_get_json, cache_set_json
from app.core.exceptions import ConflictError, NotFoundError
from app.modules.categories.models import Category
from app.modules.categories.repository import CategoryRepository
from app.modules.categories.schemas import (
    CategoryCreateRequest,
    CategoryTreeNode,
    CategoryUpdateRequest,
)
from app.utils.slug import slugify

CATEGORY_TREE_CACHE_KEY = "categories:tree:active"


class CategoriesService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = CategoryRepository(session)

    async def get_active_tree(self) -> list[dict[str, object]]:
        cached = await cache_get_json(CATEGORY_TREE_CACHE_KEY)
        if isinstance(cached, list):
            return cached

        rows = await self.repo.list_active()
        nodes_by_id: dict[UUID, CategoryTreeNode] = {
            row.id: CategoryTreeNode.model_validate(row) for row in rows
        }
        roots: list[CategoryTreeNode] = []
        for row in rows:
            node = nodes_by_id[row.id]
            if row.parent_id and row.parent_id in nodes_by_id:
                nodes_by_id[row.parent_id].children.append(node)
            else:
                roots.append(node)

        serialized = [root.model_dump(mode="json") for root in roots]
        await cache_set_json(CATEGORY_TREE_CACHE_KEY, serialized, ttl_seconds=300)
        return serialized

    async def get_by_slug(self, slug: str) -> Category:
        cat = await self.repo.get_by_slug(slug)
        if cat is None:
            raise NotFoundError("Category not found.")
        return cat

    async def create(self, payload: CategoryCreateRequest) -> Category:
        slug = slugify(payload.slug or payload.name)
        if await self.repo.get_by_slug(slug) is not None:
            raise ConflictError(f"Category slug '{slug}' already exists.")

        if payload.parent_id is not None and await self.repo.get_by_id(payload.parent_id) is None:
            raise NotFoundError("Parent category not found.")

        cat = Category(
            parent_id=payload.parent_id,
            name=payload.name.strip(),
            slug=slug,
            description=payload.description,
            image_url=payload.image_url,
            sort_order=payload.sort_order,
            is_active=payload.is_active,
        )
        await self.repo.create(cat)
        await self.session.commit()
        await self.session.refresh(cat)
        await cache_delete_prefix("categories:")
        return cat

    async def update(self, category_id: UUID, payload: CategoryUpdateRequest) -> Category:
        cat = await self.repo.get_by_id(category_id)
        if cat is None:
            raise NotFoundError("Category not found.")

        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(cat, field, value)

        await self.session.commit()
        await self.session.refresh(cat)
        await cache_delete_prefix("categories:")
        return cat

    async def delete(self, category_id: UUID) -> None:
        cat = await self.repo.get_by_id(category_id)
        if cat is None:
            raise NotFoundError("Category not found.")
        await self.repo.delete(cat)
        await self.session.commit()
        await cache_delete_prefix("categories:")
