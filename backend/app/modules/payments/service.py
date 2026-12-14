import hashlib
import json
from datetime import UTC, datetime
from typing import Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.cache import cache_delete_prefix
from app.core.exceptions import (
    ConflictError,
    ForbiddenError,
    NotFoundError,
    SquareError,
    UnauthorizedError,
)
from app.core.logging import get_logger
from app.modules.inventory.models import InventoryMovement
from app.modules.inventory.repository import InventoryRepository
from app.modules.inventory.service import InventoryService
from app.modules.notifications.service import NotificationsService
from app.modules.orders.models import Order, OrderStatusHistory
from app.modules.orders.repository import OrderRepository
from app.modules.payments.models import Payment, PaymentWebhookEvent, Refund
from app.modules.payments.repository import PaymentRepository
from app.modules.payments.schemas import (
    PaymentResponse,
    PaymentVerifyResponse,
    RazorpayVerifyRequest,
    RefundCreateRequest,
)
from app.modules.users.models import User
from app.services.razorpay import RazorpayService

logger = get_logger(__name__)


class PaymentsService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = PaymentRepository(session)
        self.orders = OrderRepository(session)

    async def verify_client_payment(
        self, payload: RazorpayVerifyRequest
    ) -> PaymentVerifyResponse:
        payment = await self.repo.get_by_razorpay_order_id_for_update(
            payload.razorpay_order_id
        )
        if payment is None:
            raise NotFoundError("Payment order not found.")

        order = await self.repo.get_order_with_items(payment.order_id)
        if order is None:
            raise NotFoundError("Associated order not found.")

        # Idempotent guard: already captured with same payment ID
        if payment.status == "captured":
            if (
                payment.razorpay_payment_id
                and payment.razorpay_payment_id != payload.razorpay_payment_id
            ):
                raise ConflictError("Order is already paid under a different payment ID.")
            return PaymentVerifyResponse(
                order_number=order.order_number,
                order_status=order.order_status,
                payment_status=order.payment_status,
                already_processed=True,
                payment=PaymentResponse.model_validate(payment),
            )

        is_valid = RazorpayService.verify_payment_signature(
            razorpay_order_id=payload.razorpay_order_id,
            razorpay_payment_id=payload.razorpay_payment_id,
            razorpay_signature=payload.razorpay_signature,
        )
        if not is_valid:
            raise SquareError(
                "Invalid Razorpay payment signature.",
                code="INVALID_PAYMENT_SIGNATURE",
            )

        await self._finalize_capture(
            payment=payment,
            order=order,
            razorpay_payment_id=payload.razorpay_payment_id,
            razorpay_signature=payload.razorpay_signature,
            method=None,
            source="client_verify",
        )
        await self.session.commit()
        await cache_delete_prefix("products:")
        await self.session.refresh(payment)
        await self.session.refresh(order)

        return PaymentVerifyResponse(
            order_number=order.order_number,
            order_status=order.order_status,
            payment_status=order.payment_status,
            already_processed=False,
            payment=PaymentResponse.model_validate(payment),
        )

    async def process_webhook(
        self,
        *,
        raw_body: bytes,
        signature_header: str | None,
        event_id_header: str | None,
    ) -> dict[str, str]:
        if not signature_header or not RazorpayService.verify_webhook_signature(
            raw_body=raw_body, signature_header=signature_header
        ):
            raise UnauthorizedError(
                "Invalid Razorpay webhook signature.",
                code="INVALID_WEBHOOK_SIGNATURE",
            )

        try:
            payload: dict[str, Any] = json.loads(raw_body.decode("utf-8"))
        except (ValueError, UnicodeDecodeError) as exc:
            raise SquareError("Malformed JSON webhook payload.") from exc

        event_type = str(payload.get("event", "unknown"))
        # Do not rely solely on unauthenticated headers for deduplication
        event_id = (
            str(payload.get("id") or "")
            or hashlib.sha256(raw_body).hexdigest()
        )

        # Deduplicate webhook deliveries
        if await self.repo.get_webhook_event(event_id) is not None:
            return {"status": "duplicate_ignored", "event_id": event_id}

        webhook_record = PaymentWebhookEvent(
            razorpay_event_id=event_id,
            event_type=event_type,
            payload_json=payload,
            status="received",
        )
        self.session.add(webhook_record)
        await self.session.flush()

        payment_entity = (
            payload.get("payload", {}).get("payment", {}).get("entity", {})
        )
        rzp_order_id = payment_entity.get("order_id")
        rzp_payment_id = payment_entity.get("id")
        method = payment_entity.get("method")

        if event_type == "payment.captured" and rzp_order_id and rzp_payment_id:
            payment = await self.repo.get_by_razorpay_order_id_for_update(
                str(rzp_order_id)
            )
            if payment is not None and payment.status != "captured":
                order = await self.repo.get_order_with_items(payment.order_id)
                if order is not None:
                    await self._finalize_capture(
                        payment=payment,
                        order=order,
                        razorpay_payment_id=str(rzp_payment_id),
                        razorpay_signature=None,
                        method=str(method) if method else None,
                        source="webhook",
                    )
            webhook_record.status = "processed"
        elif event_type == "payment.failed" and rzp_order_id:
            payment = await self.repo.get_by_razorpay_order_id_for_update(
                str(rzp_order_id)
            )
            if payment is not None and payment.status not in ("captured", "refunded"):
                payment.status = "failed"
                payment.failure_reason = str(
                    payment_entity.get("error_description") or "Payment failed"
                )
                order = await self.repo.get_order_with_items(payment.order_id)
                if order is not None and order.order_status == "pending_payment":
                    order.payment_status = "failed"
            webhook_record.status = "processed"
        else:
            webhook_record.status = "ignored"

        webhook_record.processed_at = datetime.now(UTC)
        await self.session.commit()
        await cache_delete_prefix("products:")
        return {"status": webhook_record.status, "event_id": event_id}

    async def get_payment_for_order(
        self, order_number: str, user: User
    ) -> Payment:
        order = await self.orders.get_by_order_number(order_number)
        if order is None:
            raise NotFoundError("Order not found.")
        if order.user_id != user.id and user.role not in ("admin", "super_admin"):
            raise ForbiddenError("You do not have access to this payment.")
        payment = await self.repo.get_by_order_id(order.id)
        if payment is None:
            raise NotFoundError("Payment record not found.")
        return payment

    async def issue_refund(
        self,
        payment_id: UUID,
        payload: RefundCreateRequest,
        *,
        admin_user: User,
    ) -> Refund:
        payment = await self.repo.get_by_id_for_update(payment_id)
        if payment is None:
            raise NotFoundError("Payment not found.")
        if payment.status != "captured" or not payment.razorpay_payment_id:
            raise SquareError("Only captured payments can be refunded.")

        refund_amount = payload.amount_paise or payment.amount_paise
        if refund_amount > payment.amount_paise:
            raise SquareError("Refund amount exceeds captured payment amount.")

        rzp_refund = RazorpayService().initiate_refund(
            razorpay_payment_id=payment.razorpay_payment_id,
            amount_paise=refund_amount,
            notes={"reason": payload.reason or "Admin initiated refund"},
        )
        refund = Refund(
            payment_id=payment.id,
            razorpay_refund_id=str(rzp_refund["id"]),
            amount_paise=refund_amount,
            reason=payload.reason,
            status=str(rzp_refund.get("status", "processed")),
            initiated_by=admin_user.id,
        )
        self.session.add(refund)

        if refund_amount == payment.amount_paise:
            payment.status = "refunded"
            order = await self.repo.get_order_with_items(payment.order_id)
            if order is not None:
                prev = order.order_status
                if prev not in ("cancelled", "refunded"):
                    if prev == "pending_payment":
                        await InventoryService(self.session).release_order_reservations(
                            order.id
                        )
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
                                        reason="return",
                                        reference_id=order.id,
                                        actor_id=admin_user.id,
                                        notes=f"Full refund restock ({order.order_number})",
                                    )
                                )
                order.payment_status = "refunded"
                order.order_status = "refunded"
                self.session.add(
                    OrderStatusHistory(
                        order_id=order.id,
                        from_status=prev,
                        to_status="refunded",
                        note=payload.reason or "Full refund issued.",
                        changed_by=admin_user.id,
                    )
                )

        await self.session.commit()
        await cache_delete_prefix("products:")
        await self.session.refresh(refund)
        return refund

    async def _finalize_capture(
        self,
        *,
        payment: Payment,
        order: Order,
        razorpay_payment_id: str,
        razorpay_signature: str | None,
        method: str | None,
        source: str,
    ) -> None:
        payment.razorpay_payment_id = razorpay_payment_id
        if razorpay_signature:
            payment.razorpay_signature = razorpay_signature
        if method:
            payment.method = method
        payment.status = "captured"
        payment.verified_at = datetime.now(UTC)

        has_custom = any(item.item_type == "custom_print" for item in order.items)
        next_status = "in_print_queue" if has_custom else "confirmed"
        prev_status = order.order_status

        order.payment_status = "captured"
        committed = await InventoryService(self.session).commit_order_reservations(
            order.id
        )
        if prev_status == "pending_payment":
            order.order_status = next_status
            history_note = f"Payment captured ({source}: {razorpay_payment_id})."
        elif prev_status == "cancelled" and committed == 0:
            inv_repo = InventoryRepository(self.session)
            levels = await inv_repo.get_levels_for_update(
                [item.variant_id for item in order.items]
            )
            can_fulfill = all(
                (lvl := levels.get(item.variant_id)) is not None
                and (lvl.quantity_on_hand - lvl.quantity_reserved) >= item.quantity
                for item in order.items
            )
            if can_fulfill:
                for item in order.items:
                    lvl = levels[item.variant_id]
                    lvl.quantity_on_hand -= item.quantity
                    self.session.add(
                        InventoryMovement(
                            variant_id=item.variant_id,
                            delta=-item.quantity,
                            reason="order_commit",
                            reference_id=order.id,
                            notes="Late payment capture deduction after expiry",
                        )
                    )
                order.order_status = next_status
                history_note = f"Payment captured ({source}: {razorpay_payment_id})."
            else:
                history_note = (
                    f"Late payment captured ({source}: {razorpay_payment_id}) after reservation expiry "
                    "and stock sellout — refund required."
                )
        else:
            history_note = f"Payment captured ({source}: {razorpay_payment_id})."

        self.session.add(
            OrderStatusHistory(
                order_id=order.id,
                from_status=prev_status,
                to_status=order.order_status,
                note=history_note,
                changed_by=order.user_id,
            )
        )

        if order.user_id is not None:
            readable_status = order.order_status.replace("_", " ")
            await NotificationsService(self.session).record_notification(
                user_id=order.user_id,
                event_type="order_confirmed",
                title=f"Order {order.order_number} confirmed",
                body=(
                    f"Payment received ({razorpay_payment_id}). "
                    f"Your order is now {readable_status}."
                ),
                metadata_json={"order_number": order.order_number},
            )
        logger.info(
            "payment_captured",
            order_number=order.order_number,
            razorpay_payment_id=razorpay_payment_id,
            source=source,
        )
