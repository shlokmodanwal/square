import hashlib
import hmac
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.dependencies import get_db_session
from app.main import create_app
from app.scripts.seed import seed_database
from app.services.razorpay import RazorpayService


@pytest.mark.asyncio
async def test_full_end_to_end_storefront_journey(
    sqlite_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_e2e")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "e2e_secret_789")
    get_settings.cache_clear()

    def fake_create_order(self, *, amount_paise: int, receipt: str, notes=None):
        return {"id": f"order_e2e_{receipt}", "amount": amount_paise}

    monkeypatch.setattr(RazorpayService, "create_order", fake_create_order)

    # 1. Seed initial store data (idempotent)
    await seed_database(sqlite_session)
    await seed_database(sqlite_session)

    app = create_app()

    async def _override_db():
        yield sqlite_session

    app.dependency_overrides[get_db_session] = _override_db

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            # 2. Browse College Edition drops & product detail
            drops_resp = await client.get("/api/v1/college-edition/drops")
            assert drops_resp.status_code == 200
            assert len(drops_resp.json()["data"]) >= 1

            prod_resp = await client.get(
                "/api/v1/products/monolith-heavy-oversized-tee"
            )
            assert prod_resp.status_code == 200
            variant_id = prod_resp.json()["data"]["variants"][0]["id"]

            # 3. Guest adds item -> registers -> merges cart
            guest_cart = await client.post(
                "/api/v1/cart/items",
                json={"variant_id": variant_id, "quantity": 1},
            )
            guest_token = guest_cart.json()["data"]["guest_token"]

            reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "email": "e2e.shopper@iitb.ac.in",
                    "password": "StrongPassword#1",
                    "full_name": "E2E Shopper",
                },
            )
            token = reg.json()["data"]["access_token"]
            auth = {"Authorization": f"Bearer {token}"}

            merged = await client.post(
                "/api/v1/cart/merge",
                headers={**auth, "X-Guest-Token": guest_token},
            )
            assert merged.json()["data"]["item_count"] == 1

            # 4. Checkout with seeded CAMPUS20 promo code
            chk = await client.post(
                "/api/v1/orders/checkout",
                headers={**auth, "Idempotency-Key": f"e2e_{uuid4().hex}"},
                json={
                    "promo_code": "CAMPUS20",
                    "shipping_address": {
                        "recipient_name": "E2E Shopper",
                        "phone": "+919876543210",
                        "line1": "Hostel 10, IIT Bombay",
                        "city": "Mumbai",
                        "state": "Maharashtra",
                        "postal_code": "400076",
                    },
                },
            )
            assert chk.status_code == 200
            order_num = chk.json()["data"]["order"]["order_number"]
            rzp_order_id = chk.json()["data"]["payment"]["razorpay_order_id"]
            assert chk.json()["data"]["order"]["discount_paise"] > 0

            # 5. Verify Razorpay payment signature
            rzp_pay_id = "pay_e2e_001"
            sig = hmac.new(
                b"e2e_secret_789",
                f"{rzp_order_id}|{rzp_pay_id}".encode(),
                hashlib.sha256,
            ).hexdigest()
            ver = await client.post(
                "/api/v1/payments/razorpay/verify",
                json={
                    "razorpay_order_id": rzp_order_id,
                    "razorpay_payment_id": rzp_pay_id,
                    "razorpay_signature": sig,
                },
            )
            assert ver.status_code == 200
            assert ver.json()["data"]["order_status"] == "confirmed"

            # 6. Post verified-purchase review
            rev = await client.post(
                "/api/v1/products/monolith-heavy-oversized-tee/reviews",
                headers=auth,
                json={"rating": 5, "title": "Unreal drape", "body": "10/10."},
            )
            assert rev.status_code == 201
            assert rev.json()["data"]["is_verified_purchase"] is True

            # 7. Check order visible in customer history
            orders_list = await client.get("/api/v1/orders", headers=auth)
            assert orders_list.status_code == 200
            assert orders_list.json()["data"][0]["order_number"] == order_num
    finally:
        get_settings.cache_clear()
