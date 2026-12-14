import secrets
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import Settings, get_settings
from app.core.dependencies import get_db_session
from app.core.security import create_purpose_token
from app.main import create_app
from app.modules.categories.schemas import CategoryCreateRequest
from app.modules.categories.service import CategoriesService
from app.modules.products.schemas import ProductCreateRequest, ProductVariantCreate
from app.modules.products.service import ProductsService
from app.services.razorpay import RazorpayService


def test_production_settings_rejects_insecure_defaults(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("COOKIE_SECURE", "false")
    with pytest.raises(ValueError):
        Settings(_env_file=None)

    # Strong production values should succeed cleanly
    prod_settings = Settings(
        _env_file=None,
        APP_ENV="production",
        DEBUG=False,
        COOKIE_SECURE=True,
        CORS_ORIGINS=["https://square.studio"],
        DATABASE_URL="postgresql+asyncpg://prod:StrongDbPass99!@db.internal:5432/square",
        REDIS_URL="redis://:StrongRedisPass99!@redis.internal:6379/0",
        JWT_SECRET_KEY=secrets.token_hex(32),
    )
    assert prod_settings.APP_ENV == "production"


@pytest.mark.asyncio
async def test_security_headers_openapi_and_cross_origin_refresh_blocked(
    sqlite_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("APP_ENV", "production")
    monkeypatch.setenv("COOKIE_SECURE", "true")
    monkeypatch.setenv("JWT_SECRET_KEY", secrets.token_hex(32))
    monkeypatch.setenv(
        "DATABASE_URL",
        "postgresql+asyncpg://prod:StrongProdPass#99@db.internal:5432/square",
    )
    monkeypatch.setenv("REDIS_URL", "redis://:StrongRedisPass#99@redis.internal:6379/0")
    monkeypatch.setenv("CORS_ORIGINS", "https://square.studio")
    monkeypatch.setenv("FRONTEND_BASE_URL", "https://square.studio")
    get_settings.cache_clear()

    app = create_app()

    async def _override_db():
        yield sqlite_session

    app.dependency_overrides[get_db_session] = _override_db

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="https://api.square.studio"
        ) as client:
            health = await client.get(
                "/api/v1/health",
                headers={"X-Request-ID": "bad\nheader\rinjection"},
            )
            assert health.status_code == 200
            assert health.headers["X-Frame-Options"] == "DENY"
            assert health.headers["X-Content-Type-Options"] == "nosniff"
            assert health.headers["Referrer-Policy"] == "strict-origin-when-cross-origin"
            assert "default-src 'none'" in health.headers["Content-Security-Policy"]
            assert "\n" not in health.headers["X-Request-ID"]
            assert health.headers["X-Request-ID"].startswith("req_")

            assert (await client.get("/openapi.json")).status_code == 404
            assert (await client.get("/docs")).status_code == 404

            evil_refresh = await client.post(
                "/api/v1/auth/refresh",
                headers={"Origin": "https://attacker.example"},
            )
            assert evil_refresh.status_code == 403
            assert evil_refresh.json()["error"]["code"] == "FORBIDDEN_ORIGIN"
    finally:
        get_settings.cache_clear()


@pytest.mark.asyncio
async def test_single_use_purpose_tokens_and_password_change_revokes_refresh(
    sqlite_session: AsyncSession,
) -> None:
    app = create_app()

    async def _override_db():
        yield sqlite_session

    app.dependency_overrides[get_db_session] = _override_db

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        reg = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "secuser@square.in",
                "password": "OldPassword#123",
                "full_name": "Security Tester",
            },
        )
        assert reg.status_code == 201
        user_id = reg.json()["data"]["user"]["id"]
        access = reg.json()["data"]["access_token"]
        refresh_cookie = reg.cookies.get("square_refresh_token")
        assert refresh_cookie

        # Single-use email verification token
        verify_tok = create_purpose_token(user_id, "verify_email", expires_minutes=15)
        v1 = await client.post(
            "/api/v1/auth/verify-email",
            json={"token": verify_tok},
        )
        assert v1.status_code == 200
        v2 = await client.post(
            "/api/v1/auth/verify-email",
            json={"token": verify_tok},
        )
        assert v2.status_code == 400

        # Single-use password reset token
        reset_tok = create_purpose_token(user_id, "password_reset", expires_minutes=15)
        r1 = await client.post(
            "/api/v1/auth/reset-password",
            json={"token": reset_tok, "new_password": "ResetPassword#123"},
        )
        assert r1.status_code == 200
        r2 = await client.post(
            "/api/v1/auth/reset-password",
            json={"token": reset_tok, "new_password": "AnotherPassword#123"},
        )
        assert r2.status_code == 400

        # Old refresh cookie is now revoked; sign in again, then change password -> revokes refresh
        login = await client.post(
            "/api/v1/auth/login",
            json={"email": "secuser@square.in", "password": "ResetPassword#123"},
        )
        assert login.status_code == 200
        access2 = login.json()["data"]["access_token"]
        refresh2 = login.cookies.get("square_refresh_token")
        assert refresh2

        chg = await client.patch(
            "/api/v1/users/me/password",
            headers={"Authorization": f"Bearer {access2}"},
            json={
                "current_password": "ResetPassword#123",
                "new_password": "ChangedPassword#456",
            },
        )
        assert chg.status_code == 200

        client.cookies.set("square_refresh_token", refresh2)
        post_change_refresh = await client.post("/api/v1/auth/refresh")
        assert post_change_refresh.status_code == 401
        assert access != access2


@pytest.mark.asyncio
async def test_idor_upload_injection_svg_xss_and_draft_disclosure(
    sqlite_session: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setenv("CLOUDINARY_CLOUD_NAME", "demo")
    monkeypatch.setenv("CLOUDINARY_API_KEY", "key_123")
    monkeypatch.setenv("CLOUDINARY_API_SECRET", "secret_123")
    monkeypatch.setenv("RAZORPAY_KEY_ID", "rzp_test_key")
    monkeypatch.setenv("RAZORPAY_KEY_SECRET", "rzp_test_sec")
    get_settings.cache_clear()

    def fake_create_order(self, *, amount_paise: int, receipt: str, notes=None):
        return {"id": f"order_sec_{receipt}", "amount": amount_paise}

    monkeypatch.setattr(RazorpayService, "create_order", fake_create_order)

    cat = await CategoriesService(sqlite_session).create(
        CategoryCreateRequest(name="Sec Blanks", sort_order=1)
    )
    blank = await ProductsService(sqlite_session).create_product(
        ProductCreateRequest(
            category_id=cat.id,
            title="Active Security Blank",
            sku_prefix="SQ-SEC",
            description="Heavyweight customizable blank.",
            base_price_paise=99900,
            is_customizable_blank=True,
            variants=[
                ProductVariantCreate(
                    sku="SQ-SEC-L",
                    size="L",
                    color_name="Black",
                    color_hex="#171717",
                    initial_stock=20,
                )
            ],
        )
    )
    draft_prod = await ProductsService(sqlite_session).create_product(
        ProductCreateRequest(
            category_id=cat.id,
            title="Unreleased Draft Tee",
            sku_prefix="SQ-DRF",
            description="Secret unreleased draft drop.",
            base_price_paise=129900,
            status="draft",
            variants=[
                ProductVariantCreate(
                    sku="SQ-DRF-L",
                    size="L",
                    color_name="Black",
                    color_hex="#171717",
                    initial_stock=10,
                )
            ],
        )
    )

    app = create_app()

    async def _override_db():
        yield sqlite_session

    app.dependency_overrides[get_db_session] = _override_db

    try:
        async with AsyncClient(
            transport=ASGITransport(app=app), base_url="http://test"
        ) as client:
            # 1. Draft product must not be readable publicly
            draft_resp = await client.get(f"/api/v1/products/{draft_prod.slug}")
            assert draft_resp.status_code == 404

            # 2. Unauthenticated upload-signature without high-entropy guest token rejected
            no_auth_sig = await client.post(
                "/api/v1/custom-designs/upload-signature",
                json={"subfolder": "custom-designs"},
            )
            assert no_auth_sig.status_code == 401

            weak_guest_sig = await client.post(
                "/api/v1/custom-designs/upload-signature",
                headers={"X-Guest-Token": "short"},
                json={"subfolder": "custom-designs"},
            )
            assert weak_guest_sig.status_code == 401

            strong_guest = f"sqg_{uuid4().hex}"
            good_sig = await client.post(
                "/api/v1/custom-designs/upload-signature",
                headers={"X-Guest-Token": strong_guest},
                json={"subfolder": "custom-designs"},
            )
            assert good_sig.status_code == 200
            assert "svg" not in good_sig.json()["data"]["allowed_formats"]

            # Parameter injection in subfolder rejected
            inj_sig = await client.post(
                "/api/v1/custom-designs/upload-signature",
                headers={"X-Guest-Token": strong_guest},
                json={"subfolder": "x&overwrite=true"},
            )
            assert inj_sig.status_code == 422

            # 3. Non-Cloudinary / SVG artwork URL rejected by schema validation
            bad_layer = await client.post(
                "/api/v1/custom-designs",
                headers={"X-Guest-Token": strong_guest},
                json={
                    "blank_variant_id": str(blank.variants[0].id),
                    "title": "XSS Attempt",
                    "print_method": "DTG",
                    "layers": [
                        {
                            "id": "art-xss",
                            "layer_type": "artwork",
                            "side": "front",
                            "asset_url": "https://evil.example/payload.svg",
                        }
                    ],
                },
            )
            assert bad_layer.status_code == 422

            # 4. Guest custom design IDOR: authenticated other user cannot attach guest's design
            guest_design = await client.post(
                "/api/v1/custom-designs",
                headers={"X-Guest-Token": strong_guest},
                json={
                    "blank_variant_id": str(blank.variants[0].id),
                    "title": "Guest Exclusive",
                    "print_method": "DTG",
                    "layers": [
                        {
                            "id": "txt-1",
                            "layer_type": "text",
                            "side": "front",
                            "text": "MY DESIGN",
                        }
                    ],
                },
            )
            assert guest_design.status_code == 201
            guest_design_id = guest_design.json()["data"]["id"]

            attacker_reg = await client.post(
                "/api/v1/auth/register",
                json={
                    "email": "attacker@square.in",
                    "password": "StrongPassword#1",
                    "full_name": "Attacker",
                },
            )
            attacker_headers = {
                "Authorization": f"Bearer {attacker_reg.json()['data']['access_token']}"
            }
            idor_cart = await client.post(
                "/api/v1/cart/items",
                headers=attacker_headers,
                json={
                    "item_type": "custom_print",
                    "variant_id": str(blank.variants[0].id),
                    "custom_design_id": guest_design_id,
                    "quantity": 1,
                },
            )
            assert idor_cart.status_code == 403

            # 5. Guest Idempotency-Key replay cannot leak another guest's order
            guest_bag_add = await client.post(
                "/api/v1/cart/items",
                headers={"X-Guest-Token": strong_guest},
                json={"variant_id": str(blank.variants[0].id), "quantity": 1},
            )
            assert guest_bag_add.status_code == 200

            idem_key = f"guest_{uuid4().hex}"
            guest_chk = await client.post(
                "/api/v1/orders/checkout",
                headers={"X-Guest-Token": strong_guest, "Idempotency-Key": idem_key},
                json={
                    "guest_email": "victim.guest@square.in",
                    "shipping_address": {
                        "recipient_name": "Victim Guest",
                        "phone": "+919876543210",
                        "line1": "Hostel 4",
                        "city": "Mumbai",
                        "state": "Maharashtra",
                        "postal_code": "400076",
                    },
                },
            )
            assert guest_chk.status_code == 200

            leak_attempt = await client.post(
                "/api/v1/orders/checkout",
                headers={"Idempotency-Key": idem_key},
                json={
                    "guest_email": "snooper@square.in",
                    "shipping_address": {
                        "recipient_name": "Snooper",
                        "phone": "+919876543210",
                        "line1": "Street",
                        "city": "Delhi",
                        "state": "Delhi",
                        "postal_code": "110001",
                    },
                },
            )
            assert leak_attempt.status_code == 403
    finally:
        get_settings.cache_clear()
