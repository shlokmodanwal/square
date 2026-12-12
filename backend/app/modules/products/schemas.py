from decimal import Decimal
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.schemas.common import BaseSchema


class ProductVariantCreate(BaseSchema):
    sku: str = Field(min_length=2, max_length=64)
    size: str = Field(min_length=1, max_length=16)
    color_name: str = Field(min_length=1, max_length=50)
    color_hex: str = Field(pattern=r"^#[0-9A-Fa-f]{6}$")
    price_override_paise: int | None = Field(default=None, gt=0)
    weight_grams: int = Field(default=280, gt=0)
    initial_stock: int = Field(default=0, ge=0)
    is_active: bool = True


class ProductVariantUpdate(BaseSchema):
    price_override_paise: int | None = Field(default=None, gt=0)
    weight_grams: int | None = Field(default=None, gt=0)
    is_active: bool | None = None


class ProductVariantResponse(BaseSchema):
    id: UUID
    sku: str
    size: str
    color_name: str
    color_hex: str
    price_override_paise: int | None = None
    weight_grams: int
    is_active: bool
    available_quantity: int = 0


class ProductImageCreate(BaseSchema):
    variant_color: str | None = Field(default=None, max_length=50)
    cloudinary_public_id: str = Field(min_length=1)
    url: str = Field(min_length=1)
    alt_text: str | None = Field(default=None, max_length=200)
    sort_order: int = 0
    is_primary: bool = False


class ProductImageResponse(BaseSchema):
    id: UUID
    variant_color: str | None = None
    cloudinary_public_id: str
    url: str
    alt_text: str | None = None
    sort_order: int
    is_primary: bool


class ProductCreateRequest(BaseSchema):
    category_id: UUID
    college_drop_id: UUID | None = None
    title: str = Field(min_length=2, max_length=180)
    slug: str | None = Field(default=None, min_length=2, max_length=200)
    sku_prefix: str = Field(min_length=2, max_length=40)
    description: str = Field(min_length=5)
    fabric_gsm: int | None = Field(default=240, ge=100, le=600)
    fit_type: Literal["oversized", "boxy", "regular", "relaxed"] = "oversized"
    base_price_paise: int = Field(gt=0)
    compare_at_price_paise: int | None = Field(default=None, gt=0)
    is_customizable_blank: bool = False
    status: Literal["draft", "active", "archived"] = "active"
    variants: list[ProductVariantCreate] = Field(default_factory=list)


class ProductUpdateRequest(BaseSchema):
    category_id: UUID | None = None
    college_drop_id: UUID | None = None
    title: str | None = Field(default=None, min_length=2, max_length=180)
    description: str | None = Field(default=None, min_length=5)
    fabric_gsm: int | None = Field(default=None, ge=100, le=600)
    fit_type: Literal["oversized", "boxy", "regular", "relaxed"] | None = None
    base_price_paise: int | None = Field(default=None, gt=0)
    compare_at_price_paise: int | None = Field(default=None, gt=0)
    is_customizable_blank: bool | None = None
    status: Literal["draft", "active", "archived"] | None = None


class ProductResponse(BaseSchema):
    id: UUID
    category_id: UUID
    college_drop_id: UUID | None = None
    title: str
    slug: str
    sku_prefix: str
    description: str
    fabric_gsm: int | None = None
    fit_type: str
    base_price_paise: int
    compare_at_price_paise: int | None = None
    is_customizable_blank: bool
    status: str
    avg_rating: Decimal
    review_count: int
    variants: list[ProductVariantResponse] = []
    images: list[ProductImageResponse] = []
