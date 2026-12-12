from datetime import datetime
from uuid import UUID

from pydantic import Field

from app.schemas.common import BaseSchema


class CollegeCreateRequest(BaseSchema):
    name: str = Field(min_length=2, max_length=180)
    short_code: str = Field(min_length=2, max_length=24)
    slug: str | None = Field(default=None, min_length=2, max_length=180)
    city: str = Field(min_length=2, max_length=80)
    state: str = Field(min_length=2, max_length=80)
    crest_image_url: str | None = None
    accent_hex: str | None = Field(default=None, pattern=r"^#[0-9A-Fa-f]{6}$")
    is_verified: bool = True


class CollegeResponse(BaseSchema):
    id: UUID
    name: str
    short_code: str
    slug: str
    city: str
    state: str
    crest_image_url: str | None = None
    accent_hex: str | None = None
    is_verified: bool


class CollegeDropCreateRequest(BaseSchema):
    college_id: UUID
    title: str = Field(min_length=2, max_length=160)
    slug: str | None = Field(default=None, min_length=2, max_length=180)
    batch_year: int | None = Field(default=None, ge=2020, le=2035)
    banner_url: str | None = None
    drop_starts_at: datetime | None = None
    drop_ends_at: datetime | None = None
    is_active: bool = True


class CollegeDropUpdateRequest(BaseSchema):
    title: str | None = Field(default=None, min_length=2, max_length=160)
    batch_year: int | None = Field(default=None, ge=2020, le=2035)
    banner_url: str | None = None
    drop_starts_at: datetime | None = None
    drop_ends_at: datetime | None = None
    is_active: bool | None = None


class CollegeDropResponse(BaseSchema):
    id: UUID
    college_id: UUID
    title: str
    slug: str
    batch_year: int | None = None
    banner_url: str | None = None
    drop_starts_at: datetime | None = None
    drop_ends_at: datetime | None = None
    is_active: bool


class CollegeWithDropsResponse(CollegeResponse):
    drops: list[CollegeDropResponse] = []
