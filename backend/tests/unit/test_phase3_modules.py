from uuid import uuid4

import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db_session
from app.main import create_app
from app.modules.categories.schemas import CategoryCreateRequest
from app.modules.categories.service import CategoriesService
from app.modules.inventory.models import InventoryLevel
from app.modules.inventory.schemas import InventoryAdjustRequest
from app.modules.inventory.service import InventoryService
from app.modules.orders.models import Order
from app.modules.products.schemas import ProductCreateRequest, ProductVariantCreate
from app.modules.products.service import ProductsService
from app.modules.reviews.schemas import ReviewCreateRequest
from app.modules.reviews.service import ReviewsService
from app.modules.users.models import User
from app.utils.money import calculate_gst_inclusive, format_inr
from app.utils.slug import slugify


def test_utility_helpers() -> None:
    assert slugify("IIT Bombay Mood Indigo '26!") == "iit-bombay-mood-indigo-26"
    assert format_inr(149900) == "₹1,499"
    assert calculate_gst_inclusive(112000, 12) == 12000


@pytest.mark.asyncio
async def test_auth_and_rbac_flow(sqlite_session: AsyncSession) -> None:
    app = create_app()

    async def _override_db():
        yield sqlite_session

    app.dependency_overrides[get_db_session] = _override_db

    from httpx import ASGITransport

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        reg_resp = await client.post(
            "/api/v1/auth/register",
            json={
                "email": "student@iitb.ac.in",
                "password": "StrongPassword#1",
                "full_name": "Aarav Mehta",
            },
        )
        assert reg_resp.status_code == 201
        token = reg_resp.json()["data"]["access_token"]

        me_resp = await client.get(
            "/api/v1/auth/me",
            headers={"Authorization": f"Bearer {token}"},
        )
        assert me_resp.status_code == 200
        assert me_resp.json()["data"]["email"] == "student@iitb.ac.in"

        # Customer cannot create categories (RBAC 403)
        forbidden_resp = await client.post(
            "/api/v1/categories",
            json={"name": "Hoodies"},
            headers={"Authorization": f"Bearer {token}"},
        )
        assert forbidden_resp.status_code == 403


@pytest.mark.asyncio
async def test_catalogue_inventory_and_reviews_flow(
    sqlite_session: AsyncSession,
) -> None:
    cat = await CategoriesService(sqlite_session).create(
        CategoryCreateRequest(name="Oversized Tees", sort_order=1)
    )
    prod = await ProductsService(sqlite_session).create_product(
        ProductCreateRequest(
            category_id=cat.id,
            title="Monolith Boxy Tee",
            sku_prefix="SQ-MON",
            description="240 GSM combed cotton oversized streetwear tee.",
            base_price_paise=149900,
            variants=[
                ProductVariantCreate(
                    sku="SQ-MON-BLK-L",
                    size="L",
                    color_name="Obsidian Black",
                    color_hex="#171717",
                    initial_stock=10,
                )
            ],
        )
    )
    assert len(prod.variants) == 1
    variant_id = prod.variants[0].id

    inv = InventoryService(sqlite_session)
    order = Order(
        order_number="SQ-TEST-0001",
        idempotency_key=str(uuid4()),
        subtotal_paise=449700,
        total_paise=449700,
        shipping_address_snapshot={"city": "Mumbai"},
    )
    sqlite_session.add(order)
    await sqlite_session.flush()

    await inv.reserve_items(order_id=order.id, items_qty={variant_id: 3})
    await sqlite_session.commit()

    level = await sqlite_session.get(InventoryLevel, variant_id)
    assert level is not None
    assert level.quantity_on_hand == 10
    assert level.quantity_reserved == 3

    await inv.adjust_stock(
        variant_id,
        InventoryAdjustRequest(delta=5, reason="restock", notes="New batch"),
    )
    await sqlite_session.refresh(level)
    assert level.quantity_on_hand == 15

    reviewer = User(
        email="buyer@example.com",
        password_hash="hash",
        full_name="Riya Kapoor",
        role="customer",
    )
    sqlite_session.add(reviewer)
    await sqlite_session.commit()

    review = await ReviewsService(sqlite_session).create_review(
        prod.slug,
        reviewer,
        ReviewCreateRequest(rating=5, title="Heavyweight perfection", body="Great drape."),
    )
    assert review.rating == 5
