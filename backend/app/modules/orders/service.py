import secrets
from datetime import UTC, datetime
from uuid import UUID

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import cache_delete_prefix
from app.core.config import get_settings
from app.core.exceptions import ForbiddenError, NotFoundError, SquareError
from app.modules.admin.models import Discount, DiscountUsage
from app.modules.cart.models import CartItem
from app.modules.cart.repository import CartRepository
from app.modules.cart.service import CartService
from app.modules.custom_designs.models import CustomDesign
from app.modules.inventory.service import InventoryService
from app.modules.orders.models import Order, OrderItem, OrderStatusHistory
from app.modules.orders.repository import OrderRepository
from app.modules.orders.schemas import (
    CheckoutRequest,
    CheckoutResponse,
    OrderResponse,
    RazorpayCheckoutConfig,
    TrackOrderRequest,
)
from app.modules.payments.models import Payment
from app.modules.users.models import User
from app.modules.users.repository import AddressRepository
from app.services.razorpay import RazorpayService
from app.utils.money import calculate_gst_inclusive
from app.utils.pagination import clamp_pagination

FREE_SHIPPING_THRESHOLD_PAISE = 199900
STANDARD_SHIPPING_PAISE = 9900


class OrdersService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = OrderRepository(session)
        self.carts = CartRepository(session)
        self.addresses = AddressRepository(session)

    async def checkout(
        self,
        payload: CheckoutRequest,
        *,
        idempotency_key: str,
        user: User | None,
        guest_token: str | None,
    ) -> CheckoutResponse:
        if not idempotency_key.strip():
            raise SquareError("Idempotency-Key header is required for checkout.")

        if user is None and not payload.guest_email:
            raise SquareError("guest_email is required for guest checkout.")

        # Idempotent replay check: return existing order + Razorpay intent without duplicating
        existing_order = await self.repo.get_by_idempotency_key(idempotency_key.strip())
        if existing_order is not None:
            if existing_order.user_id is not None:
                if user is None or existing_order.user_id != user.id:
                    raise ForbiddenError("Idempotency key belongs to another account.")
            else:
                if (
                    not payload.guest_email
                    or not existing_order.guest_email
                    or existing_order.guest_email.lower() != str(payload.guest_email).lower()
                ):
                    raise ForbiddenError("Idempotency key belongs to another guest checkout.")

            existing_payment = (
                await self.session.execute(
                    select(Payment).where(Payment.order_id == existing_order.id)
                )
            ).scalar_one_or_none()
            if existing_payment is None:
                raise SquareError("Existing order payment state is incomplete.")
            settings = get_settings()
            return CheckoutResponse(
                order=OrderResponse.model_validate(existing_order),
                payment=RazorpayCheckoutConfig(
                    razorpay_order_id=existing_payment.razorpay_order_id,
                    razorpay_key_id=settings.RAZORPAY_KEY_ID,
                    amount_paise=existing_payment.amount_paise,
                    currency=existing_payment.currency,
                ),
            )

        if user is None and not payload.guest_email:
            raise SquareError("guest_email is required for guest checkout.")

        address_snapshot = await self._resolve_shipping_address(payload, user=user)

        cart_service = CartService(self.session)
        cart_dto = await cart_service.get_cart(
            user_id=user.id if user else None, guest_token=guest_token
        )
        if not cart_dto.items or cart_dto.id is None:
            raise SquareError("Your shopping bag is empty.")

        discount_obj: Discount | None = None
        discount_paise = 0
        if payload.promo_code:
            discount_obj, discount_paise = await self._lock_and_compute_discount(
                payload.promo_code, subtotal_paise=cart_dto.subtotal_paise
            )

        after_discount = max(0, cart_dto.subtotal_paise - discount_paise)
        shipping_paise = (
            0
            if after_discount >= FREE_SHIPPING_THRESHOLD_PAISE or after_discount == 0
            else STANDARD_SHIPPING_PAISE
        )
        total_paise = after_discount + shipping_paise
        tax_paise = calculate_gst_inclusive(total_paise, rate_percent=12)

        order_number = self._generate_order_number()
        order = Order(
            order_number=order_number,
            idempotency_key=idempotency_key.strip(),
            user_id=user.id if user else None,
            guest_email=(user.email if user else str(payload.guest_email).lower()),
            discount_id=discount_obj.id if discount_obj else None,
            subtotal_paise=cart_dto.subtotal_paise,
            discount_paise=discount_paise,
            shipping_paise=shipping_paise,
            tax_paise=tax_paise,
            total_paise=total_paise,
            currency="INR",
            shipping_address_snapshot=address_snapshot,
            order_status="pending_payment",
            payment_status="pending",
        )
        self.session.add(order)
        await self.session.flush()

        qty_by_variant: dict[UUID, int] = {}
        for item in cart_dto.items:
            qty_by_variant[item.variant_id] = (
                qty_by_variant.get(item.variant_id, 0) + item.quantity
            )
            design_snapshot = None
            if item.custom_design_id is not None:
                design = await self.session.get(CustomDesign, item.custom_design_id)
                if design is not None:
                    design_snapshot = {
                        "title": design.title,
                        "print_method": design.print_method,
                        "spec": design.design_spec_json,
                        "preview_front_url": design.preview_front_url,
                        "preview_back_url": design.preview_back_url,
                    }

            self.session.add(
                OrderItem(
                    order_id=order.id,
                    item_type=item.item_type,
                    variant_id=item.variant_id,
                    custom_design_id=item.custom_design_id,
                    product_title_snapshot=item.product_title,
                    variant_label_snapshot=f"{item.color_name} / {item.size}",
                    sku_snapshot=item.sku,
                    design_snapshot_json=design_snapshot,
                    quantity=item.quantity,
                    unit_price_paise=item.unit_price_paise,
                    line_total_paise=item.line_total_paise,
                    production_status=(
                        "awaiting_approval"
                        if item.item_type == "custom_print"
                        else "pending"
                    ),
                )
            )

        self.session.add(
            OrderStatusHistory(
                order_id=order.id,
                from_status=None,
                to_status="pending_payment",
                note="Order created; awaiting Razorpay payment.",
                changed_by=user.id if user else None,
            )
        )

        # Reserve stock atomically inside the checkout transaction
        await InventoryService(self.session).reserve_items(
            order_id=order.id,
            items_qty=qty_by_variant,
        )

        if discount_obj is not None and discount_paise > 0:
            discount_obj.used_count += 1
            self.session.add(
                DiscountUsage(
                    discount_id=discount_obj.id,
                    user_id=user.id if user else None,
                    order_id=order.id,
                    applied_amount_paise=discount_paise,
                )
            )

        rzp_order = RazorpayService().create_order(
            amount_paise=total_paise,
            receipt=order_number,
            notes={"order_number": order_number},
        )
        rzp_order_id = str(rzp_order["id"])

        self.session.add(
            Payment(
                order_id=order.id,
                gateway="razorpay",
                razorpay_order_id=rzp_order_id,
                amount_paise=total_paise,
                currency="INR",
                status="created",
            )
        )

        # Clear cart items once order & inventory hold are committed
        await self.session.execute(
            delete(CartItem).where(CartItem.cart_id == cart_dto.id)
        )

        await self.session.commit()
        await cache_delete_prefix("products:")
        hydrated = await self.repo.get_by_order_number(order_number)
        assert hydrated is not None

        settings = get_settings()
        return CheckoutResponse(
            order=OrderResponse.model_validate(hydrated),
            payment=RazorpayCheckoutConfig(
                razorpay_order_id=rzp_order_id,
                razorpay_key_id=settings.RAZORPAY_KEY_ID,
                amount_paise=total_paise,
                currency="INR",
            ),
        )

    async def list_my_orders(
        self, user_id: UUID, *, page: int = 1, page_size: int = 20
    ) -> tuple[list[Order], int, int, int]:
        bounds = clamp_pagination(page, page_size)
        items, total = await self.repo.list_for_user(
            user_id, offset=bounds.offset, limit=bounds.page_size
        )
        return items, total, bounds.page, bounds.page_size

    async def get_order_for_user(self, order_number: str, user: User) -> Order:
        order = await self.repo.get_by_order_number(order_number)
        if order is None:
            raise NotFoundError("Order not found.")
        if order.user_id != user.id and user.role not in ("admin", "super_admin"):
            raise ForbiddenError("You do not have access to this order.")
        return order

    async def track_order_public(self, payload: TrackOrderRequest) -> Order:
        order = await self.repo.get_by_order_number(payload.order_number)
        if order is None:
            raise NotFoundError("No order matched those tracking details.")

        target_email = str(payload.email).lower()
        matches_guest = (order.guest_email or "").lower() == target_email
        matches_user = False
        if order.user_id is not None:
            owner = await self.session.get(User, order.user_id)
            matches_user = owner is not None and owner.email.lower() == target_email

        if not (matches_guest or matches_user):
            raise NotFoundError("No order matched those tracking details.")
        return order

    async def cancel_order(self, order_number: str, user: User) -> Order:
        order = await self.get_order_for_user(order_number, user)
        if order.order_status not in ("pending_payment", "confirmed"):
            raise SquareError(
                f"Order in status '{order.order_status}' can no longer be cancelled."
            )

        prev_status = order.order_status
        order.order_status = "cancelled"
        if prev_status == "pending_payment":
            await InventoryService(self.session).release_order_reservations(order.id)
        else:
            # Confirmed order cancelled before print/ship: restock via inventory adjust
            from app.modules.inventory.models import InventoryMovement
            from app.modules.inventory.repository import InventoryRepository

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
                            actor_id=user.id,
                            notes=f"Cancelled order {order.order_number}",
                        )
                    )

        cancel_note = (
            "Cancelled by customer — payment refund queued for processing."
            if prev_status == "confirmed" and order.payment_status == "captured"
            else "Cancelled by customer."
        )
        self.session.add(
            OrderStatusHistory(
                order_id=order.id,
                from_status=prev_status,
                to_status="cancelled",
                note=cancel_note,
                changed_by=user.id,
            )
        )
        await self.session.commit()
        await cache_delete_prefix("products:")
        refreshed = await self.repo.get_by_order_number(order.order_number)
        assert refreshed is not None
        return refreshed

    async def _resolve_shipping_address(
        self, payload: CheckoutRequest, *, user: User | None
    ) -> dict[str, object]:
        if payload.address_id is not None:
            if user is None:
                raise SquareError("Saved addresses require authentication.")
            addr = await self.addresses.get_owned(user.id, payload.address_id)
            if addr is None:
                raise NotFoundError("Selected shipping address not found.")
            return {
                "recipient_name": addr.recipient_name,
                "phone": addr.phone,
                "line1": addr.line1,
                "line2": addr.line2,
                "city": addr.city,
                "state": addr.state,
                "postal_code": addr.postal_code,
                "country": addr.country,
            }
        if payload.shipping_address is not None:
            return dict(payload.shipping_address.model_dump())
        raise SquareError("Provide either address_id or shipping_address.")

    async def _lock_and_compute_discount(
        self, code: str, *, subtotal_paise: int
    ) -> tuple[Discount, int]:
        from sqlalchemy import func

        stmt = (
            select(Discount)
            .where(
                func.upper(Discount.code) == code.strip().upper(),
                Discount.is_active.is_(True),
            )
            .with_for_update()
        )
        discount = (await self.session.execute(stmt)).scalar_one_or_none()
        if discount is None:
            raise NotFoundError("Promo code is invalid or inactive.")

        now = datetime.now(UTC)
        starts_at = (
            discount.starts_at.replace(tzinfo=UTC)
            if discount.starts_at and discount.starts_at.tzinfo is None
            else discount.starts_at
        )
        ends_at = (
            discount.ends_at.replace(tzinfo=UTC)
            if discount.ends_at and discount.ends_at.tzinfo is None
            else discount.ends_at
        )
        if starts_at and now < starts_at:
            raise SquareError("This promo code is not active yet.")
        if ends_at and now > ends_at:
            raise SquareError("This promo code has expired.")
        if discount.usage_limit is not None and discount.used_count >= discount.usage_limit:
            raise SquareError("This promo code has reached its redemption limit.")
        if subtotal_paise < discount.min_order_paise:
            raise SquareError(
                f"Minimum order of ₹{discount.min_order_paise // 100} required for this code."
            )

        if discount.discount_type == "percentage":
            raw = (subtotal_paise * discount.value) // 100
            if discount.max_discount_paise is not None:
                raw = min(raw, discount.max_discount_paise)
        else:
            raw = discount.value
        return discount, min(subtotal_paise, max(0, raw))

    @staticmethod
    def _generate_order_number() -> str:
        year = datetime.now(UTC).year
        suffix = secrets.token_hex(3).upper()
        return f"SQ-{year}-{suffix}"
