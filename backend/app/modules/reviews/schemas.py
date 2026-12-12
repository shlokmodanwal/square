from datetime import datetime
from uuid import UUID

from pydantic import Field

from app.schemas.common import BaseSchema


class ReviewCreateRequest(BaseSchema):
    rating: int = Field(ge=1, le=5)
    title: str | None = Field(default=None, max_length=140)
    body: str | None = Field(default=None, max_length=2000)


class ReviewUpdateRequest(BaseSchema):
    rating: int | None = Field(default=None, ge=1, le=5)
    title: str | None = Field(default=None, max_length=140)
    body: str | None = Field(default=None, max_length=2000)


class ReviewResponse(BaseSchema):
    id: UUID
    product_id: UUID
    user_id: UUID
    rating: int
    title: str | None = None
    body: str | None = None
    is_verified_purchase: bool
    created_at: datetime
