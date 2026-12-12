from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import EmailStr, Field

from app.schemas.common import BaseSchema


class ShippingAddressInput(BaseSchema):
    recipient_name: str = Field(min_length=2, max_length=120)
    phone: str = Field(min_length=8, max_length=20)
    line1: str = Field(min_length=3, max_length=200)
    line2: str | None = Field(default=None, max_length=200)
    city: str = Field(min_length=2, max_length=80)
    state: str = Field(min_length=2, max_length=80)
    postal_code: str = Field(min_length=4, max_length=12)
    country: str = Field(default="IN", min_length=2, max_length=2)


class CheckoutRequest(BaseSchema):
    address_id: UUID | None = None
    shipping_address: ShippingAddressInput | None = None
    guest_email: EmailStr | None = None
    promo_code: str | None = Field(default=None, max_length=64)


class TrackOrderRequest(BaseSchema):
    order_number: str = Field(min_length=4, max_length=32)
    email: EmailStr


class OrderItemResponse(BaseSchema):
    id: UUID
    item_type: str
    variant_id: UUID
    custom_design_id: UUID | None = None
    product_title_snapshot: str
    variant_label_snapshot: str
    sku_snapshot: str
    design_snapshot_json: dict[str, Any] | None = None
    quantity: int
    unit_price_paise: int
    line_total_paise: int
    production_status: str


class OrderStatusHistoryResponse(BaseSchema):
    id: UUID
    from_status: str | None = None
    to_status: str
    note: str | None = None
    created_at: datetime


class OrderResponse(BaseSchema):
    id: UUID
    order_number: str
    user_id: UUID | None = None
    guest_email: str | None = None
    subtotal_paise: int
    discount_paise: int
    shipping_paise: int
    tax_paise: int
    total_paise: int
    currency: str
    shipping_address_snapshot: dict[str, Any]
    order_status: str
    payment_status: str
    tracking_number: str | None = None
    courier_name: str | None = None
    created_at: datetime
    items: list[OrderItemResponse] = []
    status_history: list[OrderStatusHistoryResponse] = []


class RazorpayCheckoutConfig(BaseSchema):
    razorpay_order_id: str
    razorpay_key_id: str
    amount_paise: int
    currency: str = "INR"


class CheckoutResponse(BaseSchema):
    order: OrderResponse
    payment: RazorpayCheckoutConfig
