from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.dependencies import DbSession, UserRole, require_roles
from app.core.logging import request_id_ctx
from app.modules.admin.schemas import (
    AdminBulkQuoteCreateRequest,
    AdminBulkStatusUpdateRequest,
    AdminCustomerStatusUpdateRequest,
    AdminCustomerSummaryResponse,
    AdminOrderStatusUpdateRequest,
    AnalyticsOverviewResponse,
    DiscountCreateRequest,
    DiscountResponse,
    DiscountUpdateRequest,
    SalesAnalyticsResponse,
)
from app.modules.admin.service import AdminService
from app.modules.bulk_orders.schemas import BulkOrderResponse
from app.modules.custom_designs.schemas import (
    CustomDesignResponse,
    CustomDesignReviewRequest,
)
from app.modules.orders.schemas import OrderResponse
from app.modules.products.schemas import ProductResponse
from app.modules.products.service import ProductsService
from app.modules.users.models import User
from app.modules.users.schemas import UserProfileResponse
from app.schemas.common import APIResponse, PaginationMeta, ResponseMeta

router = APIRouter(prefix="/admin", tags=["Admin"])

AdminDep = Annotated[
    User, Depends(require_roles(UserRole.ADMIN, UserRole.SUPER_ADMIN))
]
ReviewerDep = Annotated[
    User,
    Depends(
        require_roles(
            UserRole.DESIGNER_REVIEWER, UserRole.ADMIN, UserRole.SUPER_ADMIN
        )
    ),
]


@router.get(
    "/analytics/overview",
    response_model=APIResponse[AnalyticsOverviewResponse],
)
async def get_analytics_overview(
    _admin: AdminDep,
    db: DbSession,
) -> APIResponse[AnalyticsOverviewResponse]:
    data = await AdminService(db).get_analytics_overview()
    return APIResponse(
        data=data,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get(
    "/analytics/sales-series",
    response_model=APIResponse[SalesAnalyticsResponse],
)
async def get_sales_analytics(
    _admin: AdminDep,
    db: DbSession,
    granularity: str = Query(default="daily", pattern="^(daily|weekly|monthly)$"),
) -> APIResponse[SalesAnalyticsResponse]:
    data = await AdminService(db).get_sales_analytics(granularity=granularity)
    return APIResponse(
        data=data,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/products", response_model=APIResponse[list[ProductResponse]])
async def list_admin_products(
    _admin: AdminDep,
    db: DbSession,
    status_filter: str | None = Query(default=None, alias="status"),
    q: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> APIResponse[list[ProductResponse]]:
    items, total, safe_page, safe_size = await ProductsService(db).list_catalogue(
        q=q,
        status=status_filter or "all",
        page=page,
        page_size=page_size,
    )
    return APIResponse(
        data=items,
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=safe_page, page_size=safe_size, total_items=total
            ),
        ),
    )


@router.get("/orders", response_model=APIResponse[list[OrderResponse]])
async def list_admin_orders(
    _admin: AdminDep,
    db: DbSession,
    status_filter: str | None = Query(default=None, alias="status"),
    payment_status: str | None = None,
    q: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> APIResponse[list[OrderResponse]]:
    items, total, safe_page, safe_size = await AdminService(db).list_orders(
        status=status_filter,
        payment_status=payment_status,
        q=q,
        page=page,
        page_size=page_size,
    )
    return APIResponse(
        data=[OrderResponse.model_validate(item) for item in items],
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=safe_page, page_size=safe_size, total_items=total
            ),
        ),
    )


@router.patch(
    "/orders/{order_number}/status",
    response_model=APIResponse[OrderResponse],
)
async def update_admin_order_status(
    order_number: str,
    payload: AdminOrderStatusUpdateRequest,
    admin_user: AdminDep,
    db: DbSession,
) -> APIResponse[OrderResponse]:
    order = await AdminService(db).update_order_status(
        order_number, payload, admin_user=admin_user
    )
    return APIResponse(
        data=OrderResponse.model_validate(order),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get(
    "/custom-designs/queue",
    response_model=APIResponse[list[CustomDesignResponse]],
)
async def list_custom_design_queue(
    _reviewer: ReviewerDep,
    db: DbSession,
    status_filter: str | None = Query(default="pending_review", alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
) -> APIResponse[list[CustomDesignResponse]]:
    items, total, safe_page, safe_size = await AdminService(
        db
    ).list_design_review_queue(
        status=status_filter, page=page, page_size=page_size
    )
    return APIResponse(
        data=[CustomDesignResponse.model_validate(item) for item in items],
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=safe_page, page_size=safe_size, total_items=total
            ),
        ),
    )


@router.post(
    "/custom-designs/{design_id}/review",
    response_model=APIResponse[CustomDesignResponse],
)
async def review_custom_design_admin(
    design_id: UUID,
    payload: CustomDesignReviewRequest,
    reviewer: ReviewerDep,
    db: DbSession,
) -> APIResponse[CustomDesignResponse]:
    design = await AdminService(db).review_custom_design(
        design_id, payload, reviewer=reviewer
    )
    return APIResponse(
        data=CustomDesignResponse.model_validate(design),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/bulk-orders", response_model=APIResponse[list[BulkOrderResponse]])
async def list_admin_bulk_orders(
    _admin: AdminDep,
    db: DbSession,
    status_filter: str | None = Query(default=None, alias="status"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
) -> APIResponse[list[BulkOrderResponse]]:
    items, total, safe_page, safe_size = await AdminService(db).list_bulk_orders(
        status=status_filter, page=page, page_size=page_size
    )
    return APIResponse(
        data=[BulkOrderResponse.model_validate(item) for item in items],
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=safe_page, page_size=safe_size, total_items=total
            ),
        ),
    )


@router.post(
    "/bulk-orders/{request_number}/quotes",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[BulkOrderResponse],
)
async def issue_admin_bulk_quote(
    request_number: str,
    payload: AdminBulkQuoteCreateRequest,
    admin_user: AdminDep,
    db: DbSession,
) -> APIResponse[BulkOrderResponse]:
    req = await AdminService(db).issue_bulk_quote(
        request_number, payload, admin_user=admin_user
    )
    return APIResponse(
        data=BulkOrderResponse.model_validate(req),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch(
    "/bulk-orders/{request_number}/status",
    response_model=APIResponse[BulkOrderResponse],
)
async def update_admin_bulk_status(
    request_number: str,
    payload: AdminBulkStatusUpdateRequest,
    admin_user: AdminDep,
    db: DbSession,
) -> APIResponse[BulkOrderResponse]:
    req = await AdminService(db).update_bulk_status(
        request_number, payload, admin_user=admin_user
    )
    return APIResponse(
        data=BulkOrderResponse.model_validate(req),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get(
    "/customers",
    response_model=APIResponse[list[AdminCustomerSummaryResponse]],
)
async def list_admin_customers(
    _admin: AdminDep,
    db: DbSession,
    q: str | None = None,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
) -> APIResponse[list[AdminCustomerSummaryResponse]]:
    items, total, safe_page, safe_size = await AdminService(db).list_customers(
        q=q, page=page, page_size=page_size
    )
    return APIResponse(
        data=items,
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=safe_page, page_size=safe_size, total_items=total
            ),
        ),
    )


@router.patch(
    "/customers/{user_id}/status",
    response_model=APIResponse[UserProfileResponse],
)
async def update_admin_customer_status(
    user_id: UUID,
    payload: AdminCustomerStatusUpdateRequest,
    admin_user: AdminDep,
    db: DbSession,
) -> APIResponse[UserProfileResponse]:
    updated = await AdminService(db).update_customer_status(
        user_id, payload, actor=admin_user
    )
    return APIResponse(
        data=UserProfileResponse.model_validate(updated),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/discounts", response_model=APIResponse[list[DiscountResponse]])
async def list_admin_discounts(
    _admin: AdminDep, db: DbSession
) -> APIResponse[list[DiscountResponse]]:
    items = await AdminService(db).list_discounts()
    return APIResponse(
        data=[DiscountResponse.model_validate(d) for d in items],
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/discounts",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[DiscountResponse],
)
async def create_admin_discount(
    payload: DiscountCreateRequest,
    admin_user: AdminDep,
    db: DbSession,
) -> APIResponse[DiscountResponse]:
    discount = await AdminService(db).create_discount(payload, admin_user=admin_user)
    return APIResponse(
        data=DiscountResponse.model_validate(discount),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch(
    "/discounts/{discount_id}",
    response_model=APIResponse[DiscountResponse],
)
async def update_admin_discount(
    discount_id: UUID,
    payload: DiscountUpdateRequest,
    _admin: AdminDep,
    db: DbSession,
) -> APIResponse[DiscountResponse]:
    discount = await AdminService(db).update_discount(discount_id, payload)
    return APIResponse(
        data=DiscountResponse.model_validate(discount),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
