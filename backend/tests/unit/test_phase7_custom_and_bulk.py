from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.dependencies import get_db_session
from app.core.security import create_access_token
from app.main import create_app
from app.modules.bulk_orders.models import BulkOrderQuote
from app.modules.categories.schemas import CategoryCreateRequest
from app.modules.categories.service import CategoriesService
from app.modules.products.schemas import ProductCreateRequest, ProductVariantCreate
from app.modules.products.service import ProductsService
from app.modules.users.models import User
from app.services.razorpay import RazorpayService


@pytest.mark.asyncio
async def test_custom_printing_approval_cart_checkout_and_bulk_orders(
    sqlite_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_square_key")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "square_test_secret_123")
    get_settings.cache_clear()

    def fake_create_order(self, *, amount_paise: int, receipt: str, notes=None):
        return {"id": f"order_rzp_{receipt}", "amount": amount_paise}

    monkeypatch.setattr(RazorpayService, "create_order", fake_create_order)

    cat = await CategoriesService(sqlite_session).create(
        CategoryCreateRequest(name="Custom Blanks", sort_order=1)
    )
    blank = await ProductsService(sqlite_session).create_product(
        ProductCreateRequest(
            category_id=cat.id,
            title="Studio 280 Heavy Blank",
            sku_prefix="SQ-BLK",
            description="280 GSM French Terry customizable blank.",
            base_price_paise=99900,
            is_customizable_blank=True,
            variants=[
                ProductVariantCreate(
                    sku="SQ-BLK-OBS-L",
                    size="L",
                    color_name="Obsidian Black",
                    color_hex="#171717",
                    initial_stock=50,
                )
            ],
        )
    )
    variant_id = str(blank.variants[0].id)

    reviewer = User(
        email="reviewer@square.in",
        password_hash="hash",
        full_name="QA Lead",
        role="designer_reviewer",
    )
    sqlite_session.add(reviewer)
    await sqlite_session.commit()
    reviewer_token = create_access_token(reviewer.id, reviewer.role)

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
                    "email": "creator@iitd.ac.in",
                    "password": "StrongPassword#1",
                    "full_name": "Ananya Sen",
                },
            )
            assert reg.status_code == 201
            user_token = reg.json()["data"]["access_token"]
            user_headers = {"Authorization": f"Bearer {user_token}"}

            # 1. List customizable blanks
            blanks_resp = await client.get("/api/v1/custom-designs/blanks")
            assert blanks_resp.status_code == 200
            assert len(blanks_resp.json()["data"]) == 1

            # 2. Authoritative quote calculation:
            # blank (99900) + base (25000) + PUFF (12000) + extra side (15000)
            # + 1 text (5000) = 156900
            layers = [
                {
                    "id": "art-1",
                    "layer_type": "artwork",
                    "side": "front",
                    "asset_url": "https://res.cloudinary.com/demo/image/upload/sample.png",
                },
                {
                    "id": "txt-1",
                    "layer_type": "text",
                    "side": "back",
                    "text": "RENDEZVOUS 26",
                    "color_hex": "#C6F135",
                },
            ]
            quote_resp = await client.post(
                "/api/v1/custom-designs/quote",
                json={
                    "blank_variant_id": variant_id,
                    "print_method": "PUFF",
                    "layers": layers,
                    "quantity": 2,
                },
            )
            assert quote_resp.status_code == 200
            assert quote_resp.json()["data"]["unit_price_paise"] == 156900
            assert quote_resp.json()["data"]["total_price_paise"] == 313800

            # 3. Create custom design, submit for QA, and approve as reviewer
            create_resp = await client.post(
                "/api/v1/custom-designs",
                headers=user_headers,
                json={
                    "blank_variant_id": variant_id,
                    "title": "Fest Crew Tee",
                    "print_method": "PUFF",
                    "layers": layers,
                },
            )
            assert create_resp.status_code == 201
            design_id = create_resp.json()["data"]["id"]
            assert create_resp.json()["data"]["approval_status"] == "draft"

            submit_resp = await client.post(
                f"/api/v1/custom-designs/{design_id}/submit",
                headers=user_headers,
            )
            assert submit_resp.status_code == 200
            assert submit_resp.json()["data"]["approval_status"] == "pending_review"

            review_resp = await client.post(
                f"/api/v1/custom-designs/{design_id}/review",
                headers={"Authorization": f"Bearer {reviewer_token}"},
                json={"decision": "approved", "feedback": "300 DPI verified."},
            )
            assert review_resp.status_code == 200
            assert review_resp.json()["data"]["approval_status"] == "approved"

            # 4. Add custom design to cart and verify custom unit price used
            cart_resp = await client.post(
                "/api/v1/cart/items",
                headers=user_headers,
                json={
                    "item_type": "custom_print",
                    "variant_id": variant_id,
                    "custom_design_id": design_id,
                    "quantity": 1,
                },
            )
            assert cart_resp.status_code == 200
            assert cart_resp.json()["data"]["subtotal_paise"] == 156900

            chk_resp = await client.post(
                "/api/v1/orders/checkout",
                headers={**user_headers, "Idempotency-Key": f"cust_{uuid4().hex}"},
                json={
                    "shipping_address": {
                        "recipient_name": "Ananya Sen",
                        "phone": "+919876543210",
                        "line1": "Kailash Hostel, IIT Delhi",
                        "city": "New Delhi",
                        "state": "Delhi",
                        "postal_code": "110016",
                    }
                },
            )
            assert chk_resp.status_code == 200
            assert (
                chk_resp.json()["data"]["order"]["items"][0]["production_status"]
                == "awaiting_approval"
            )

            # 5. Bulk Order: MOQ < 15 fails 422, valid 50-unit request + quote acceptance succeeds
            bad_bulk = await client.post(
                "/api/v1/bulk-orders",
                headers=user_headers,
                json={
                    "organization_name": "Robotics Club",
                    "contact_name": "Ananya Sen",
                    "contact_email": "creator@iitd.ac.in",
                    "contact_phone": "+919876543210",
                    "blank_product_id": str(blank.id),
                    "size_breakdown": {"M": 5, "L": 5},
                    "total_quantity": 10,
                },
            )
            assert bad_bulk.status_code == 422

            est_resp = await client.post(
                "/api/v1/bulk-orders/estimate",
                json={
                    "blank_product_id": str(blank.id),
                    "total_quantity": 60,
                    "print_sides": 2,
                },
            )
            assert est_resp.status_code == 200
            assert est_resp.json()["data"]["discount_percent"] == 20

            bulk_resp = await client.post(
                "/api/v1/bulk-orders",
                headers=user_headers,
                json={
                    "organization_name": "Rendezvous Core Team",
                    "contact_name": "Ananya Sen",
                    "contact_email": "creator@iitd.ac.in",
                    "contact_phone": "+919876543210",
                    "blank_product_id": str(blank.id),
                    "custom_design_id": design_id,
                    "size_breakdown": {"S": 10, "M": 25, "L": 20, "XL": 5},
                    "total_quantity": 60,
                },
            )
            assert bulk_resp.status_code == 201
            bulk_id = bulk_resp.json()["data"]["id"]
            req_number = bulk_resp.json()["data"]["request_number"]

            # Issue quote and accept it
            from uuid import UUID

            quote = BulkOrderQuote(
                bulk_order_id=UUID(bulk_id),
                version=1,
                unit_price_paise=95000,
                setup_fee_paise=0,
                total_paise=5700000,
                valid_until=datetime.now(UTC) + timedelta(days=7),
                status="sent",
            )
            sqlite_session.add(quote)
            await sqlite_session.commit()

            acc_resp = await client.post(
                f"/api/v1/bulk-orders/{req_number}/quotes/{quote.id}/accept",
                headers=user_headers,
            )
            assert acc_resp.status_code == 200
            assert acc_resp.json()["data"]["status"] == "quote_accepted"
    finally:
        get_settings.cache_clear()
