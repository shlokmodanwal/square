import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db_session
from app.main import create_app
from app.modules.admin.models import Discount
from app.modules.categories.schemas import CategoryCreateRequest
from app.modules.categories.service import CategoriesService
from app.modules.products.schemas import ProductCreateRequest, ProductVariantCreate
from app.modules.products.service import ProductsService


@pytest.mark.asyncio
async def test_guest_cart_stock_check_merge_and_discount_preview(
    sqlite_session: AsyncSession,
) -> None:
    cat = await CategoriesService(sqlite_session).create(
        CategoryCreateRequest(name="Boxy Tees", sort_order=1)
    )
    prod = await ProductsService(sqlite_session).create_product(
        ProductCreateRequest(
            category_id=cat.id,
            title="Acid Grid Tee",
            sku_prefix="SQ-ACID",
            description="260 GSM heavyweight boxy streetwear T-shirt.",
            fit_type="boxy",
            base_price_paise=150000,
            variants=[
                ProductVariantCreate(
                    sku="SQ-ACID-BLK-M",
                    size="M",
                    color_name="Obsidian Black",
                    color_hex="#171717",
                    initial_stock=4,
                )
            ],
        )
    )
    variant_id = str(prod.variants[0].id)

    sqlite_session.add(
        Discount(
            code="CAMPUS20",
            discount_type="percentage",
            value=20,
            min_order_paise=100000,
            max_discount_paise=50000,
            is_active=True,
        )
    )
    await sqlite_session.commit()

    app = create_app()

    async def _override_db():
        yield sqlite_session

    app.dependency_overrides[get_db_session] = _override_db

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        # 1. Catalogue search/filter works
        cat_resp = await client.get("/api/v1/products?q=Acid&fit=boxy&size=M")
        assert cat_resp.status_code == 200
        assert cat_resp.json()["meta"]["pagination"]["total_items"] == 1

        # 2. Add item as guest
        add_resp = await client.post(
            "/api/v1/cart/items",
            json={"variant_id": variant_id, "quantity": 2},
        )
        assert add_resp.status_code == 200
        cart = add_resp.json()["data"]
        guest_token = cart["guest_token"]
        item_id = cart["items"][0]["id"]
        assert guest_token is not None
        assert cart["subtotal_paise"] == 300000

        # 3. Exceeding stock returns 409 INSUFFICIENT_STOCK
        over_resp = await client.patch(
            f"/api/v1/cart/items/{item_id}",
            headers={"X-Guest-Token": guest_token},
            json={"quantity": 10},
        )
        assert over_resp.status_code == 409
        assert over_resp.json()["error"]["code"] == "INSUFFICIENT_STOCK"

        # 4. Discount preview calculates 20% capped at 50000 paise (₹500)
        disc_resp = await client.post(
            "/api/v1/cart/apply-discount",
            headers={"X-Guest-Token": guest_token},
            json={"code": "campus20"},
        )
        assert disc_resp.status_code == 200
        assert disc_resp.json()["data"]["discount_paise"] == 50000
        assert disc_resp.json()["data"]["estimated_total_paise"] == 250000

        # 5. Register user & merge guest cart into authenticated cart
        reg_resp = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "shopper@square.in",
                "password": "StrongPassword#1",
                "full_name": "Kabir Rao",
            },
        )
        assert reg_resp.status_code == 201
        token = reg_resp.json()["data"]["access_token"]

        merge_resp = await client.post(
            "/api/v1/cart/merge",
            headers={
                "Authorization": f"Bearer {token}",
                "X-Guest-Token": guest_token,
            },
        )
        assert merge_resp.status_code == 200
        assert merge_resp.json()["data"]["item_count"] == 2
        assert merge_resp.json()["data"]["subtotal_paise"] == 300000
