from collections import defaultdict
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import cache_delete_prefix
from app.core.exceptions import ConflictError, ForbiddenError, NotFoundError, SquareError
from app.modules.admin.models import AuditLog, Discount
from app.modules.auth.repository import RefreshTokenRepository
from app.modules.admin.repository import AdminRepository
from app.modules.admin.schemas import (
    AdminBulkQuoteCreateRequest,
    AdminBulkStatusUpdateRequest,
    AdminCustomerStatusUpdateRequest,
    AdminCustomerSummaryResponse,
    AdminOrderStatusUpdateRequest,
    AnalyticsOverviewResponse,
    DiscountCreateRequest,
    DiscountUpdateRequest,
    SalesAnalyticsResponse,
    SalesSeriesPoint,
    TopSkuItem,
)
from app.modules.bulk_orders.models import (
    BulkOrderQuote,
    BulkOrderRequest,
    BulkOrderStatusHistory,
)
from app.modules.bulk_orders.repository import BulkOrderRepository
from app.modules.custom_designs.models import CustomDesign
from app.modules.custom_designs.repository import CustomDesignRepository
from app.modules.custom_designs.schemas import CustomDesignReviewRequest
from app.modules.custom_designs.service import CustomDesignsService
from app.modules.inventory.models import InventoryMovement
from app.modules.inventory.repository import InventoryRepository
from app.modules.inventory.service import InventoryService
from app.modules.notifications.service import NotificationsService
from app.modules.orders.models import Order, OrderStatusHistory
from app.modules.orders.repository import OrderRepository
from app.modules.users.models import User
from app.utils.pagination import clamp_pagination


class AdminService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = AdminRepository(session)
        self.orders = OrderRepository(session)
        self.designs = CustomDesignRepository(session)
        self.bulk = BulkOrderRepository(session)

    async def get_analytics_overview(self) -> AnalyticsOverviewResponse:
        metrics = await self.repo.get_analytics_overview()
        return AnalyticsOverviewResponse(**metrics)

    async def get_sales_analytics(
        self, *, granularity: str = "daily"
    ) -> SalesAnalyticsResponse:
        orders = await self.repo.list_paid_orders_for_series()
        buckets: dict[str, dict[str, int]] = defaultdict(
            lambda: {"count": 0, "revenue": 0}
        )
        for dt, total_paise in orders:
            if granularity == "monthly":
                key = dt.strftime("%Y-%m")
            elif granularity == "weekly":
                iso = dt.isocalendar()
                key = f"{iso.year}-W{iso.week:02d}"
            else:
                key = dt.strftime("%Y-%m-%d")
            buckets[key]["count"] += 1
            buckets[key]["revenue"] += total_paise

        series = [
            SalesSeriesPoint(
                bucket=k,
                order_count=v["count"],
                revenue_paise=v["revenue"],
            )
            for k, v in sorted(buckets.items())
        ]
        top_skus = [
            TopSkuItem(
                sku=sku,
                product_title=title,
                units_sold=units,
                revenue_paise=rev,
            )
            for sku, title, units, rev in await self.repo.list_top_skus()
        ]
        return SalesAnalyticsResponse(series=series, top_skus=top_skus)

    async def list_orders(
        self,
        *,
        status: str | None = None,
        payment_status: str | None = None,
        q: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[Order], int, int, int]:
        bounds = clamp_pagination(page, page_size)
        items, total = await self.repo.list_orders(
            status=status,
            payment_status=payment_status,
            q=q,
            offset=bounds.offset,
            limit=bounds.page_size,
        )
        return items, total, bounds.page, bounds.page_size

    async def update_order_status(
        self,
        order_number: str,
        payload: AdminOrderStatusUpdateRequest,
        *,
        admin_user: User,
    ) -> Order:
        order = await self.orders.get_by_order_number(order_number)
        if order is None:
            raise NotFoundError("Order not found.")

        prev = order.order_status
        if prev in ("cancelled", "refunded") and payload.order_status != prev:
            raise SquareError(f"Closed orders in status '{prev}' cannot be updated.")
        if (
            prev == "pending_payment"
            and order.payment_status != "captured"
            and payload.order_status != "cancelled"
        ):
            raise SquareError(
                "Unpaid orders cannot advance into fulfillment before payment capture."
            )

        if payload.order_status == "cancelled" and prev != "cancelled":
            if prev == "pending_payment":
                await InventoryService(self.session).release_order_reservations(order.id)
            else:
                inv_repo = InventoryRepository(self.session)
                levels = await inv_repo.get_levels_for_update(
                    [item.variant_id for item in order.items]
                )
                for item in order.items:
                    lvl = levels.get(item.variant_id)
                    if lvl is not None:
                        lvl.quantity_on_hand += item.quantity
                        self.session.add(
                            InventoryMovement(
                                variant_id=item.variant_id,
                                delta=item.quantity,
                                reason="order_cancel",
                                reference_id=order.id,
                                actor_id=admin_user.id,
                                notes=f"Cancelled order {order.order_number} by admin",
                            )
                        )

        order.order_status = payload.order_status
        if payload.tracking_number is not None:
            order.tracking_number = payload.tracking_number.strip() or None
        if payload.courier_name is not None:
            order.courier_name = payload.courier_name.strip() or None

        self.session.add(
            OrderStatusHistory(
                order_id=order.id,
                from_status=prev,
                to_status=payload.order_status,
                note=payload.note or f"Status updated by admin to {payload.order_status}.",
                changed_by=admin_user.id,
            )
        )
        self.session.add(
            AuditLog(
                actor_id=admin_user.id,
                action="order.status_updated",
                resource_type="order",
                resource_id=order.id,
                diff_json={"from": prev, "to": payload.order_status},
            )
        )
        if order.user_id is not None:
            readable_title = payload.order_status.replace("_", " ").title()
            await NotificationsService(self.session).record_notification(
                user_id=order.user_id,
                event_type="order_status_updated",
                title=f"Order {order.order_number} · {readable_title}",
                body=payload.note
                or f"Your order is now {payload.order_status.replace('_', ' ')}.",
                metadata_json={"order_number": order.order_number},
            )

        await self.session.commit()
        await cache_delete_prefix("products:")
        refreshed = await self.orders.get_by_order_number(order.order_number)
        assert refreshed is not None
        return refreshed

    async def list_design_review_queue(
        self,
        *,
        status: str | None = "pending_review",
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[CustomDesign], int, int, int]:
        bounds = clamp_pagination(page, page_size)
        items, total = await self.designs.list_review_queue(
            status_filter=status,
            offset=bounds.offset,
            limit=bounds.page_size,
        )
        return items, total, bounds.page, bounds.page_size

    async def review_custom_design(
        self,
        design_id: UUID,
        payload: CustomDesignReviewRequest,
        *,
        reviewer: User,
    ) -> CustomDesign:
        design = await CustomDesignsService(self.session).review_design(
            design_id, payload, reviewer=reviewer
        )
        self.session.add(
            AuditLog(
                actor_id=reviewer.id,
                action="custom_design.reviewed",
                resource_type="custom_design",
                resource_id=design.id,
                diff_json={"decision": payload.decision, "feedback": payload.feedback},
            )
        )
        await self.session.commit()
        return design

    async def list_bulk_orders(
        self,
        *,
        status: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[BulkOrderRequest], int, int, int]:
        bounds = clamp_pagination(page, page_size)
        items, total = await self.bulk.list_all(
            status_filter=status,
            offset=bounds.offset,
            limit=bounds.page_size,
        )
        return items, total, bounds.page, bounds.page_size

    async def issue_bulk_quote(
        self,
        request_number: str,
        payload: AdminBulkQuoteCreateRequest,
        *,
        admin_user: User,
    ) -> BulkOrderRequest:
        req = await self.bulk.get_by_request_number(request_number)
        if req is None:
            raise NotFoundError("Bulk order request not found.")

        max_ver = int(
            (
                await self.session.execute(
                    select(func.coalesce(func.max(BulkOrderQuote.version), 0)).where(
                        BulkOrderQuote.bulk_order_id == req.id
                    )
                )
            ).scalar_one()
        )
        next_version = max_ver + 1
        total_paise = (payload.unit_price_paise * req.total_quantity) + payload.setup_fee_paise

        self.session.add(
            BulkOrderQuote(
                bulk_order_id=req.id,
                version=next_version,
                unit_price_paise=payload.unit_price_paise,
                setup_fee_paise=payload.setup_fee_paise,
                total_paise=total_paise,
                valid_until=datetime.now(UTC) + timedelta(days=payload.valid_days),
                status="sent",
                created_by=admin_user.id,
            )
        )
        prev = req.status
        req.status = "quoted"
        self.session.add(
            BulkOrderStatusHistory(
                bulk_order_id=req.id,
                from_status=prev,
                to_status="quoted",
                note=f"Official quote v{next_version} issued.",
                changed_by=admin_user.id,
            )
        )
        self.session.add(
            AuditLog(
                actor_id=admin_user.id,
                action="bulk_order.quoted",
                resource_type="bulk_order",
                resource_id=req.id,
                diff_json={"version": next_version, "total_paise": total_paise},
            )
        )
        await self.session.commit()
        refreshed = await self.bulk.get_by_request_number(req.request_number)
        assert refreshed is not None
        return refreshed

    async def update_bulk_status(
        self,
        request_number: str,
        payload: AdminBulkStatusUpdateRequest,
        *,
        admin_user: User,
    ) -> BulkOrderRequest:
        req = await self.bulk.get_by_request_number(request_number)
        if req is None:
            raise NotFoundError("Bulk order request not found.")

        prev = req.status
        req.status = payload.status
        self.session.add(
            BulkOrderStatusHistory(
                bulk_order_id=req.id,
                from_status=prev,
                to_status=payload.status,
                note=payload.note or f"Updated by admin to {payload.status}.",
                changed_by=admin_user.id,
            )
        )
        await self.session.commit()
        refreshed = await self.bulk.get_by_request_number(req.request_number)
        assert refreshed is not None
        return refreshed

    async def list_customers(
        self,
        *,
        q: str | None = None,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[AdminCustomerSummaryResponse], int, int, int]:
        bounds = clamp_pagination(page, page_size)
        rows, total = await self.repo.list_customers(
            q=q, offset=bounds.offset, limit=bounds.page_size
        )
        items = [
            AdminCustomerSummaryResponse(
                id=u.id,
                email=u.email,
                phone=u.phone,
                full_name=u.full_name,
                role=u.role,
                is_active=u.is_active,
                is_verified=u.is_verified,
                created_at=u.created_at,
                order_count=cnt,
                total_spent_paise=spent,
            )
            for u, cnt, spent in rows
        ]
        return items, total, bounds.page, bounds.page_size

    async def update_customer_status(
        self,
        user_id: UUID,
        payload: AdminCustomerStatusUpdateRequest,
        *,
        actor: User,
    ) -> User:
        target = await self.session.get(User, user_id)
        if target is None:
            raise NotFoundError("User not found.")

        role_changed = False
        deactivated = False
        if payload.role is not None and payload.role != target.role:
            if actor.role != "super_admin":
                raise ForbiddenError("Only super_admin can modify user roles.")
            target.role = payload.role
            role_changed = True

        if payload.is_active is not None:
            if target.id == actor.id and not payload.is_active:
                raise SquareError("You cannot deactivate your own admin account.")
            if target.is_active and not payload.is_active:
                deactivated = True
            target.is_active = payload.is_active

        if role_changed or deactivated:
            await RefreshTokenRepository(self.session).revoke_all_for_user(target.id)

        self.session.add(
            AuditLog(
                actor_id=actor.id,
                action="user.status_updated",
                resource_type="user",
                resource_id=target.id,
                diff_json=payload.model_dump(exclude_none=True),
            )
        )
        await self.session.commit()
        await self.session.refresh(target)
        return target

    async def list_discounts(self) -> list[Discount]:
        return await self.repo.list_discounts()

    async def create_discount(
        self, payload: DiscountCreateRequest, *, admin_user: User
    ) -> Discount:
        code = payload.code.strip().upper()
        if await self.repo.get_discount_by_code(code) is not None:
            raise ConflictError(f"Promo code '{code}' already exists.")
        if payload.discount_type == "percentage" and payload.value > 100:
            raise SquareError("Percentage discount cannot exceed 100.")

        discount = Discount(
            code=code,
            discount_type=payload.discount_type,
            value=payload.value,
            min_order_paise=payload.min_order_paise,
            max_discount_paise=payload.max_discount_paise,
            usage_limit=payload.usage_limit,
            starts_at=payload.starts_at,
            ends_at=payload.ends_at,
            is_active=payload.is_active,
        )
        self.session.add(discount)
        await self.session.flush()
        self.session.add(
            AuditLog(
                actor_id=admin_user.id,
                action="discount.created",
                resource_type="discount",
                resource_id=discount.id,
                diff_json={"code": code},
            )
        )
        await self.session.commit()
        await self.session.refresh(discount)
        return discount

    async def update_discount(
        self, discount_id: UUID, payload: DiscountUpdateRequest
    ) -> Discount:
        discount = await self.repo.get_discount_by_id(discount_id)
        if discount is None:
            raise NotFoundError("Discount not found.")
        for field, value in payload.model_dump(exclude_unset=True).items():
            setattr(discount, field, value)
        await self.session.commit()
        await self.session.refresh(discount)
        return discount
