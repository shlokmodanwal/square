from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import Field

from app.schemas.common import BaseSchema


class AnalyticsOverviewResponse(BaseSchema):
    total_revenue_paise: int
    total_orders: int
    average_order_value_paise: int
    ready_made_revenue_paise: int
    custom_print_revenue_paise: int
    pending_design_reviews: int
    open_bulk_requests: int
    low_stock_sku_count: int
    total_customers: int


class SalesSeriesPoint(BaseSchema):
    bucket: str
    order_count: int
    revenue_paise: int


class TopSkuItem(BaseSchema):
    sku: str
    product_title: str
    units_sold: int
    revenue_paise: int


class SalesAnalyticsResponse(BaseSchema):
    series: list[SalesSeriesPoint]
    top_skus: list[TopSkuItem]


class AdminOrderStatusUpdateRequest(BaseSchema):
    order_status: Literal[
        "confirmed",
        "in_print_queue",
        "printing",
        "quality_check",
        "packed",
        "shipped",
        "delivered",
        "cancelled",
    ]
    tracking_number: str | None = Field(default=None, max_length=80)
    courier_name: str | None = Field(default=None, max_length=60)
    note: str | None = Field(default=None, max_length=500)


class AdminBulkQuoteCreateRequest(BaseSchema):
    unit_price_paise: int = Field(gt=0)
    setup_fee_paise: int = Field(default=0, ge=0)
    valid_days: int = Field(default=7, ge=1, le=90)


class AdminBulkStatusUpdateRequest(BaseSchema):
    status: Literal[
        "under_review",
        "in_production",
        "quality_check",
        "dispatched",
        "completed",
        "cancelled",
    ]
    note: str | None = Field(default=None, max_length=500)


class AdminCustomerSummaryResponse(BaseSchema):
    id: UUID
    email: str
    phone: str | None = None
    full_name: str
    role: str
    is_active: bool
    is_verified: bool
    created_at: datetime
    order_count: int
    total_spent_paise: int


class AdminCustomerStatusUpdateRequest(BaseSchema):
    is_active: bool | None = None
    role: Literal["customer", "designer_reviewer", "admin", "super_admin"] | None = None


class DiscountCreateRequest(BaseSchema):
    code: str = Field(min_length=2, max_length=64)
    discount_type: Literal["percentage", "fixed_paise"]
    value: int = Field(gt=0)
    min_order_paise: int = Field(default=0, ge=0)
    max_discount_paise: int | None = Field(default=None, gt=0)
    usage_limit: int | None = Field(default=None, gt=0)
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool = True


class DiscountUpdateRequest(BaseSchema):
    is_active: bool | None = None
    usage_limit: int | None = Field(default=None, gt=0)
    ends_at: datetime | None = None


class DiscountResponse(BaseSchema):
    id: UUID
    code: str
    discount_type: str
    value: int
    min_order_paise: int
    max_discount_paise: int | None = None
    usage_limit: int | None = None
    used_count: int
    starts_at: datetime | None = None
    ends_at: datetime | None = None
    is_active: bool
    created_at: datetime
