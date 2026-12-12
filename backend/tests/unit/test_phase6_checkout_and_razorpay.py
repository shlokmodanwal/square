import hashlib
import hmac
import json
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.dependencies import get_db_session
from app.main import create_app
from app.modules.categories.schemas import CategoryCreateRequest
from app.modules.categories.service import CategoriesService
from app.modules.inventory.models import InventoryLevel
from app.modules.products.schemas import ProductCreateRequest, ProductVariantCreate
from app.modules.products.service import ProductsService
from app.services.razorpay import RazorpayService


@pytest.mark.asyncio
async def test_checkout_idempotency_razorpay_verify_and_webhook(
    sqlite_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_square_key")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "square_test_secret_123")
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", "square_webhook_secret_456")
    get_settings.cache_clear()

    def fake_create_order(self, *, amount_paise: int, receipt: str, notes=None):
        return {
            "id": f"order_rzp_{receipt}",
            "amount": amount_paise,
            "currency": "INR",
            "receipt": receipt,
        }

    monkeypatch.setattr(RazorpayService, "create_order", fake_create_order)

    cat = await CategoriesService(sqlite_session).create(
        CategoryCreateRequest(name="Graphic Tees", sort_order=1)
    )
    prod = await ProductsService(sqlite_session).create_product(
        ProductCreateRequest(
            category_id=cat.id,
            title="Campus Heavy Tee",
            sku_prefix="SQ-CMP",
            description="240 GSM heavyweight graphic tee.",
            base_price_paise=120000,
            variants=[
                ProductVariantCreate(
                    sku="SQ-CMP-BLK-L",
                    size="L",
                    color_name="Obsidian Black",
                    color_hex="#171717",
                    initial_stock=10,
                )
            ],
        )
    )
    variant_id = prod.variants[0].id

    app = create_app()

    async def _override_db():
        yield sqlite_session

    app.dependency_overrides[get_db_session] = _override_db

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "email": "checkout@square.in",
                    "password": "StrongPassword#1",
                    "full_name": "Dev Patel",
                },
            )
            assert reg.status_code == 201
            token = reg.json()["data"]["access_token"]
            auth_headers = {"Authorization": f"Bearer {token}"}

            add_resp = await client.post(
                "/api/v1/cart/items",
                headers=auth_headers,
                json={"variant_id": str(variant_id), "quantity": 2},
            )
            assert add_resp.status_code == 200

            idem_key = f"chk_{uuid4().hex}"
            checkout_payload = {
                "shipping_address": {
                    "recipient_name": "Dev Patel",
                    "phone": "+919876543210",
                    "line1": "Hostel 5, IIT Bombay",
                    "city": "Mumbai",
                    "state": "Maharashtra",
                    "postal_code": "400076",
                    "country": "IN",
                }
            }
            chk1 = await client.post(
                "/api/v1/orders/checkout",
                headers={**auth_headers, "Idempotency-Key": idem_key},
                json=checkout_payload,
            )
            assert chk1.status_code == 200
            data1 = chk1.json()["data"]
            order_number = data1["order"]["order_number"]
            rzp_order_id = data1["payment"]["razorpay_order_id"]
            # Subtotal 240000 >= 199900 -> free shipping!
            assert data1["order"]["shipping_paise"] == 0
            assert data1["order"]["total_paise"] == 240000

            # Idempotent replay returns exact same order without duplicate deduction
            chk2 = await client.post(
                "/api/v1/orders/checkout",
                headers={**auth_headers, "Idempotency-Key": idem_key},
                json=checkout_payload,
            )
            assert chk2.status_code == 200
            assert chk2.json()["data"]["order"]["order_number"] == order_number

            level = await sqlite_session.get(InventoryLevel, variant_id)
            assert level is not None
            assert level.quantity_on_hand == 10
            assert level.quantity_reserved == 2

            # Reject tampered Razorpay signature
            bad_verify = await client.post(
                "/api/v1/payments/razorpay/verify",
                json={
                    "razorpay_order_id": rzp_order_id,
                    "razorpay_payment_id": "pay_tampered_001",
                    "razorpay_signature": "deadbeefdeadbeef",
                },
            )
            assert bad_verify.status_code == 400
            assert bad_verify.json()["error"]["code"] == "INVALID_PAYMENT_SIGNATURE"

            # Valid HMAC-SHA256 verification captures payment and commits inventory
            rzp_payment_id = "pay_valid_001"
            sig = hmac.new(
                b"square_test_secret_123",
                f"{rzp_order_id}|{rzp_payment_id}".encode(),
                hashlib.sha256,
            ).hexdigest()

            ok_verify = await client.post(
                "/api/v1/payments/razorpay/verify",
                json={
                    "razorpay_order_id": rzp_order_id,
                    "razorpay_payment_id": rzp_payment_id,
                    "razorpay_signature": sig,
                },
            )
            assert ok_verify.status_code == 200
            assert ok_verify.json()["data"]["order_status"] == "confirmed"
            assert ok_verify.json()["data"]["already_processed"] is False

            # Replay verify is idempotent and does not double-commit stock
            replay_verify = await client.post(
                "/api/v1/payments/razorpay/verify",
                json={
                    "razorpay_order_id": rzp_order_id,
                    "razorpay_payment_id": rzp_payment_id,
                    "razorpay_signature": sig,
                },
            )
            assert replay_verify.status_code == 200
            assert replay_verify.json()["data"]["already_processed"] is True

            await sqlite_session.refresh(level)
            assert level.quantity_on_hand == 8
            assert level.quantity_reserved == 0

            # Webhook verification & deduplication
            wh_body = json.dumps(
                {
                    "event": "payment.captured",
                    "payload": {
                        "payment": {
                            "entity": {
                                "id": rzp_payment_id,
                                "order_id": rzp_order_id,
                                "method": "upi",
                            }
                        }
                    },
                }
            ).encode()

            bad_wh = await client.post(
                "/api/v1/payments/razorpay/webhook",
                content=wh_body,
                headers={"X-Razorpay-Signature": "bad_sig"},
            )
            assert bad_wh.status_code == 401

            wh_sig = hmac.new(
                b"square_webhook_secret_456", wh_body, hashlib.sha256
            ).hexdigest()
            ok_wh = await client.post(
                "/api/v1/payments/razorpay/webhook",
                content=wh_body,
                headers={
                    "X-Razorpay-Signature": wh_sig,
                    "X-Razorpay-Event-Id": "evt_test_001",
                },
            )
            assert ok_wh.status_code == 200
            assert ok_wh.json()["data"]["status"] == "processed"

            dup_wh = await client.post(
                "/api/v1/payments/razorpay/webhook",
                content=wh_body,
                headers={
                    "X-Razorpay-Signature": wh_sig,
                    "X-Razorpay-Event-Id": "evt_test_001",
                },
            )
            assert dup_wh.status_code == 200
            assert dup_wh.json()["data"]["status"] == "duplicate_ignored"

            # Public tracking works for matching email & rejects wrong email
            track_ok = await client.post(
                "/api/v1/orders/track",
                json={"order_number": order_number, "email": "checkout@square.in"},
            )
            assert track_ok.status_code == 200
            assert track_ok.json()["data"]["order_status"] == "confirmed"

            track_bad = await client.post(
                "/api/v1/orders/track",
                json={"order_number": order_number, "email": "other@square.in"},
            )
            assert track_bad.status_code == 404

            # Customer cancellation restores stock
            cancel_resp = await client.post(
                f"/api/v1/orders/{order_number}/cancel",
                headers=auth_headers,
            )
            assert cancel_resp.status_code == 200
            assert cancel_resp.json()["data"]["order_status"] == "cancelled"
            await sqlite_session.refresh(level)
            assert level.quantity_on_hand == 10
    finally:
        get_settings.cache_clear()
