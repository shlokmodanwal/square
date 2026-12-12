from datetime import datetime
from uuid import UUID

from pydantic import Field

from app.schemas.common import BaseSchema


class RazorpayVerifyRequest(BaseSchema):
    razorpay_order_id: str = Field(min_length=4, max_length=80)
    razorpay_payment_id: str = Field(min_length=4, max_length=80)
    razorpay_signature: str = Field(min_length=10)


class RefundCreateRequest(BaseSchema):
    amount_paise: int | None = Field(default=None, gt=0)
    reason: str | None = Field(default=None, max_length=500)


class PaymentResponse(BaseSchema):
    id: UUID
    order_id: UUID
    gateway: str
    razorpay_order_id: str
    razorpay_payment_id: str | None = None
    amount_paise: int
    currency: str
    status: str
    method: str | None = None
    verified_at: datetime | None = None


class PaymentVerifyResponse(BaseSchema):
    order_number: str
    order_status: str
    payment_status: str
    already_processed: bool = False
    payment: PaymentResponse


class RefundResponse(BaseSchema):
    id: UUID
    payment_id: UUID
    razorpay_refund_id: str
    amount_paise: int
    reason: str | None = None
    status: str
    created_at: datetime
