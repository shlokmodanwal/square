from uuid import UUID

from pydantic import Field

from app.schemas.common import BaseSchema


class CategoryCreateRequest(BaseSchema):
    parent_id: UUID | None = None
    name: str = Field(min_length=2, max_length=100)
    slug: str | None = Field(default=None, min_length=2, max_length=120)
    description: str | None = None
    image_url: str | None = None
    sort_order: int = 0
    is_active: bool = True


class CategoryUpdateRequest(BaseSchema):
    parent_id: UUID | None = None
    name: str | None = Field(default=None, min_length=2, max_length=100)
    description: str | None = None
    image_url: str | None = None
    sort_order: int | None = None
    is_active: bool | None = None


class CategoryResponse(BaseSchema):
    id: UUID
    parent_id: UUID | None = None
    name: str
    slug: str
    description: str | None = None
    image_url: str | None = None
    sort_order: int
    is_active: bool


class CategoryTreeNode(CategoryResponse):
    children: list["CategoryTreeNode"] = []
