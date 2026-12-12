from typing import Literal
from uuid import UUID

from pydantic import Field

from app.schemas.common import BaseSchema


class CartAddItemRequest(BaseSchema):
    item_type: Literal["ready_made", "custom_print"] = "ready_made"
    variant_id: UUID
    custom_design_id: UUID | None = None
    quantity: int = Field(default=1, ge=1, le=50)


class CartUpdateItemRequest(BaseSchema):
    quantity: int = Field(ge=0, le=50)


class CartDiscountPreviewRequest(BaseSchema):
    code: str = Field(min_length=2, max_length=64)


class CartItemResponse(BaseSchema):
    id: UUID
    item_type: str
    variant_id: UUID
    custom_design_id: UUID | None = None
    product_id: UUID
    product_slug: str
    product_title: str
    sku: str
    size: str
    color_name: str
    color_hex: str
    image_url: str | None = None
    quantity: int
    available_quantity: int
    unit_price_paise: int
    line_total_paise: int


class CartResponse(BaseSchema):
    id: UUID | None = None
    guest_token: str | None = None
    items: list[CartItemResponse] = []
    item_count: int = 0
    subtotal_paise: int = 0


class CartDiscountPreviewResponse(BaseSchema):
    code: str
    discount_type: str
    discount_paise: int
    subtotal_paise: int
    estimated_total_paise: int
