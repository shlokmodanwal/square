import pytest
from httpx import AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import (
    create_access_token,
    decode_access_token,
    generate_refresh_token,
    hash_password,
    verify_password,
)
from app.models import Base
from app.modules.categories.models import Category
from app.repositories.base import BaseRepository


def test_all_expected_tables_registered_in_metadata() -> None:
    expected = {
        "users",
        "user_addresses",
        "refresh_tokens",
        "categories",
        "collections",
        "product_collections",
        "colleges",
        "college_edition_drops",
        "products",
        "product_variants",
        "product_images",
        "inventory_levels",
        "inventory_reservations",
        "inventory_movements",
        "custom_design_templates",
        "custom_designs",
        "custom_design_assets",
        "custom_design_approvals",
        "bulk_order_requests",
        "bulk_order_quotes",
        "bulk_order_status_history",
        "carts",
        "cart_items",
        "discounts",
        "discount_usages",
        "orders",
        "order_items",
        "order_status_history",
        "payments",
        "payment_webhook_events",
        "refunds",
        "reviews",
        "notifications",
        "audit_logs",
    }
    assert expected.issubset(set(Base.metadata.tables.keys()))


def test_password_and_jwt_helpers() -> None:
    hashed = hash_password("SquareStreetwear#2026")
    assert verify_password("SquareStreetwear#2026", hashed) is True
    assert verify_password("wrong-password", hashed) is False

    token = create_access_token("user-123", "customer")
    claims = decode_access_token(token)
    assert claims["sub"] == "user-123"
    assert claims["role"] == "customer"

    raw, digest = generate_refresh_token()
    assert raw != digest
    assert len(digest) == 64


@pytest.mark.asyncio
async def test_base_repository_crud_and_pagination(
    sqlite_session: AsyncSession,
) -> None:
    repo = BaseRepository(sqlite_session, Category)
    cat = Category(name="Oversized Tees", slug="oversized-tees", sort_order=1)
    created = await repo.create(cat)
    assert created.id is not None

    fetched = await repo.get_by_id(created.id)
    assert fetched is not None
    assert fetched.slug == "oversized-tees"

    items, total = await repo.list_paginated(page=1, page_size=10)
    assert total == 1
    assert len(items) == 1


@pytest.mark.asyncio
async def test_health_endpoint(api_client: AsyncClient) -> None:
    response = await api_client.get("/api/v1/health")
    assert response.status_code == 200
    body = response.json()
    assert body["success"] is True
    assert body["data"]["status"] == "ok"
    assert "X-Request-ID" in response.headers
