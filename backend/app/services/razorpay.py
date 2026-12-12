import hashlib
import hmac
from typing import Any

import razorpay

from app.core.config import get_settings
from app.core.exceptions import SquareError


class RazorpayService:
    """Adapter for Razorpay order creation, signature validation, and refunds."""

    def _client(self) -> razorpay.Client:
        settings = get_settings()
        if not (settings.RAZORPAY_KEY_ID and settings.RAZORPAY_KEY_SECRET):
            raise SquareError(
                "Razorpay credentials are not configured.",
                code="PAYMENT_GATEWAY_UNAVAILABLE",
                status_code=503,
            )
        return razorpay.Client(
            auth=(settings.RAZORPAY_KEY_ID, settings.RAZORPAY_KEY_SECRET)
        )

    def create_order(
        self,
        *,
        amount_paise: int,
        receipt: str,
        notes: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        client = self._client()
        payload = {
            "amount": amount_paise,
            "currency": "INR",
            "receipt": receipt,
            "payment_capture": 1,
            "notes": notes or {},
        }
        return dict(client.order.create(data=payload))

    @staticmethod
    def verify_payment_signature(
        *,
        razorpay_order_id: str,
        razorpay_payment_id: str,
        razorpay_signature: str,
    ) -> bool:
        """Constant-time HMAC-SHA256 verification of Razorpay checkout response."""
        settings = get_settings()
        if not settings.RAZORPAY_KEY_SECRET:
            return False
        message = f"{razorpay_order_id}|{razorpay_payment_id}".encode()
        expected = hmac.new(
            settings.RAZORPAY_KEY_SECRET.encode("utf-8"),
            message,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, razorpay_signature)

    @staticmethod
    def verify_webhook_signature(*, raw_body: bytes, signature_header: str) -> bool:
        """Constant-time HMAC-SHA256 verification of raw Razorpay webhook body."""
        settings = get_settings()
        if not settings.RAZORPAY_WEBHOOK_SECRET:
            return False
        expected = hmac.new(
            settings.RAZORPAY_WEBHOOK_SECRET.encode("utf-8"),
            raw_body,
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, signature_header)

    def initiate_refund(
        self,
        *,
        razorpay_payment_id: str,
        amount_paise: int,
        notes: dict[str, str] | None = None,
    ) -> dict[str, Any]:
        client = self._client()
        return dict(
            client.payment.refund(
                razorpay_payment_id,
                {"amount": amount_paise, "notes": notes or {}},
            )
        )
