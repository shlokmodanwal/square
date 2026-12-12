from datetime import datetime
from uuid import UUID

from pydantic import Field

from app.schemas.common import BaseSchema


class CollectionCreateRequest(BaseSchema):
    title: str = Field(min_length=2, max_length=140)
    slug: str | None = Field(default=None, min_length=2, max_length=160)
    subtitle: str | None = Field(default=None, max_length=255)
    description: str | None = None
    hero_image_url: str | None = None
    is_limited_drop: bool = False
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool = True


class CollectionUpdateRequest(BaseSchema):
    title: str | None = Field(default=None, min_length=2, max_length=140)
    subtitle: str | None = Field(default=None, max_length=255)
    description: str | None = None
    hero_image_url: str | None = None
    is_limited_drop: bool | None = None
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool | None = None


class CollectionProductsSyncRequest(BaseSchema):
    product_ids: list[UUID] = Field(default_factory=list)


class CollectionResponse(BaseSchema):
    id: UUID
    title: str
    slug: str
    subtitle: str | None = None
    description: str | None = None
    hero_image_url: str | None = None
    is_limited_drop: bool
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool
