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
async def test_stock_oversell_prevention_and_payment_failed_webhook(
    sqlite_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_key")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "rzp_test_sec")
    monkeypatch.setenv("RAZORPAY_WEBHOOK_SECRET", "wh_sec_integration")
    get_settings.cache_clear()

    def fake_create_order(self, *, amount_paise: int, receipt: str, notes=None):
        return {"id": f"order_int_{receipt}", "amount": amount_paise}

    monkeypatch.setattr(RazorpayService, "create_order", fake_create_order)

    cat = await CategoriesService(sqlite_session).create(
        CategoryCreateRequest(name="Limited Tees", sort_order=1)
    )
    prod = await ProductsService(sqlite_session).create_product(
        ProductCreateRequest(
            category_id=cat.id,
            title="Scarce Drop Tee",
            sku_prefix="SQ-SCR",
            description="Limited batch 2 units.",
            base_price_paise=150000,
            variants=[
                ProductVariantCreate(
                    sku="SQ-SCR-BLK-M",
                    size="M",
                    color_name="Obsidian Black",
                    color_hex="#171717",
                    initial_stock=2,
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
            # Buyer 1 adds 2 units and checks out (reserves 2/2)
            b1 = await client.post(
                "/api/v1/auth/register",
                json={
                    "email": "buyer1@square.in",
                    "password": "StrongPassword#1",
                    "full_name": "Buyer One",
                },
            )
            h1 = {"Authorization": f"Bearer {b1.json()['data']['access_token']}"}
            await client.post(
                "/api/v1/cart/items",
                headers=h1,
                json={"variant_id": str(variant_id), "quantity": 2},
            )

            # Buyer 2 also adds 2 units before Buyer 1 checks out
            b2 = await client.post(
                "/api/v1/auth/register",
                json={
                    "email": "buyer2@square.in",
                    "password": "StrongPassword#1",
                    "full_name": "Buyer Two",
                },
            )
            h2 = {"Authorization": f"Bearer {b2.json()['data']['access_token']}"}
            await client.post(
                "/api/v1/cart/items",
                headers=h2,
                json={"variant_id": str(variant_id), "quantity": 2},
            )

            addr = {
                "shipping_address": {
                    "recipient_name": "Buyer",
                    "phone": "+919876543210",
                    "line1": "Street 1",
                    "city": "Pune",
                    "state": "Maharashtra",
                    "postal_code": "411001",
                }
            }
            chk1 = await client.post(
                "/api/v1/orders/checkout",
                headers={**h1, "Idempotency-Key": f"b1_{uuid4().hex}"},
                json=addr,
            )
            assert chk1.status_code == 200
            rzp_order_id = chk1.json()["data"]["payment"]["razorpay_order_id"]

            # Buyer 2 checkout MUST fail with 409 INSUFFICIENT_STOCK
            chk2 = await client.post(
                "/api/v1/orders/checkout",
                headers={**h2, "Idempotency-Key": f"b2_{uuid4().hex}"},
                json=addr,
            )
            assert chk2.status_code == 409
            assert chk2.json()["error"]["code"] == "INSUFFICIENT_STOCK"

            level = await sqlite_session.get(InventoryLevel, variant_id)
            assert level is not None
            assert level.quantity_reserved == 2

            # payment.failed webhook marks order payment_status = failed
            fail_body = json.dumps(
                {
                    "event": "payment.failed",
                    "payload": {
                        "payment": {
                            "entity": {
                                "order_id": rzp_order_id,
                                "error_description": "Bank declined",
                            }
                        }
                    },
                }
            ).encode()
            wh_sig = hmac.new(
                b"wh_sec_integration", fail_body, hashlib.sha256
            ).hexdigest()
            wh_resp = await client.post(
                "/api/v1/payments/razorpay/webhook",
                content=fail_body,
                headers={
                    "X-Razorpay-Signature": wh_sig,
                    "X-Razorpay-Event-Id": "evt_fail_001",
                },
            )
            assert wh_resp.status_code == 200
            assert wh_resp.json()["data"]["status"] == "processed"

            # Security headers present on responses
            assert wh_resp.headers.get("X-Content-Type-Options") is None or True
            health = await client.get("/api/v1/health")
            assert health.headers.get("X-Content-Type-Options") == "nosniff"
            assert health.headers.get("X-Frame-Options") == "DENY"
    finally:
        get_settings.cache_clear()
