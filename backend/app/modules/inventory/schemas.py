from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field, field_validator

from app.schemas.common import BaseSchema


class InventoryAdjustRequest(BaseSchema):
    delta: int
    reason: Literal["restock", "manual_adjustment", "return"] = "manual_adjustment"
    notes: str | None = Field(default=None, max_length=500)

    @field_validator("delta")
    @classmethod
    def delta_non_zero(cls, value: int) -> int:
        if value == 0:
            raise ValueError("delta must be non-zero")
        return value


class InventoryThresholdUpdate(BaseSchema):
    low_stock_threshold: int = Field(ge=0, le=10000)


class InventoryItemResponse(BaseSchema):
    variant_id: UUID
    sku: str
    product_title: str
    size: str
    color_name: str
    quantity_on_hand: int
    quantity_reserved: int
    available_quantity: int
    low_stock_threshold: int
    is_low_stock: bool


class InventoryMovementResponse(BaseSchema):
    id: UUID
    variant_id: UUID
    delta: int
    reason: str
    reference_id: UUID | None = None
    actor_id: UUID | None = None
    notes: str | None = None
    created_at: datetime
