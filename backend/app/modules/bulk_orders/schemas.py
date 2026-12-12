from datetime import date, datetime
from uuid import UUID

from pydantic import EmailStr, Field, model_validator

from app.schemas.common import BaseSchema


class BulkEstimateRequest(BaseSchema):
    blank_product_id: UUID
    total_quantity: int = Field(ge=15, le=10000)
    print_sides: int = Field(default=1, ge=1, le=3)


class BulkEstimateResponse(BaseSchema):
    total_quantity: int
    discount_percent: int
    estimated_unit_price_paise: int
    estimated_total_paise: int


class BulkOrderCreateRequest(BaseSchema):
    organization_name: str = Field(min_length=2, max_length=160)
    contact_name: str = Field(min_length=2, max_length=120)
    contact_email: EmailStr
    contact_phone: str = Field(min_length=8, max_length=20)
    blank_product_id: UUID
    custom_design_id: UUID | None = None
    size_breakdown: dict[str, int]
    total_quantity: int = Field(ge=15, le=10000)
    target_delivery_date: date | None = None
    notes: str | None = Field(default=None, max_length=2000)

    @model_validator(mode="after")
    def validate_size_breakdown_sum(self) -> "BulkOrderCreateRequest":
        cleaned = {k.upper(): v for k, v in self.size_breakdown.items() if v > 0}
        if not cleaned:
            raise ValueError("size_breakdown must contain at least one size quantity.")
        if sum(cleaned.values()) != self.total_quantity:
            raise ValueError("Sum of size_breakdown quantities must equal total_quantity.")
        self.size_breakdown = cleaned
        return self


class BulkOrderQuoteResponse(BaseSchema):
    id: UUID
    version: int
    unit_price_paise: int
    setup_fee_paise: int
    total_paise: int
    valid_until: datetime
    status: str
    created_at: datetime


class BulkOrderResponse(BaseSchema):
    id: UUID
    request_number: str
    user_id: UUID | None = None
    organization_name: str
    contact_name: str
    contact_email: str
    contact_phone: str
    blank_product_id: UUID
    custom_design_id: UUID | None = None
    size_breakdown_json: dict[str, int]
    total_quantity: int
    target_delivery_date: date | None = None
    notes: str | None = None
    status: str
    created_at: datetime
    quotes: list[BulkOrderQuoteResponse] = []
