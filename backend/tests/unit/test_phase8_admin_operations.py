import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.dependencies import get_db_session
from app.core.security import create_access_token
from app.main import create_app
from app.modules.categories.schemas import CategoryCreateRequest
from app.modules.categories.service import CategoriesService
from app.modules.orders.models import Order, OrderItem
from app.modules.products.schemas import ProductCreateRequest, ProductVariantCreate
from app.modules.products.service import ProductsService
from app.modules.users.models import User


@pytest.mark.asyncio
async def test_admin_analytics_orders_bulk_discounts_and_rbac(
    sqlite_session: AsyncSession,
) -> None:
    admin = User(
        email="ops@square.in",
        password_hash="hash",
        full_name="Ops Admin",
        role="admin",
    )
    customer = User(
        email="cust@square.in",
        password_hash="hash",
        full_name="Meera Nair",
        role="customer",
    )
    sqlite_session.add_all([admin, customer])
    await sqlite_session.flush()

    cat = await CategoriesService(sqlite_session).create(
        CategoryCreateRequest(name="Admin Tees", sort_order=1)
    )
    prod = await ProductsService(sqlite_session).create_product(
        ProductCreateRequest(
            category_id=cat.id,
            title="Square Admin Test Tee",
            sku_prefix="SQ-ADM",
            description="240 GSM oversized cotton tee.",
            base_price_paise=150000,
            is_customizable_blank=True,
            variants=[
                ProductVariantCreate(
                    sku="SQ-ADM-BLK-L",
                    size="L",
                    color_name="Obsidian Black",
                    color_hex="#171717",
                    initial_stock=5,
                )
            ],
        )
    )

    order = Order(
        order_number="SQ-2026-ADM001",
        idempotency_key="adm_idem_1",
        user_id=customer.id,
        guest_email=customer.email,
        subtotal_paise=300000,
        total_paise=300000,
        shipping_address_snapshot={"city": "Bengaluru"},
        order_status="confirmed",
        payment_status="captured",
    )
    sqlite_session.add(order)
    await sqlite_session.flush()

    sqlite_session.add(
        OrderItem(
            order_id=order.id,
            item_type="ready_made",
            variant_id=prod.variants[0].id,
            product_title_snapshot=prod.title,
            variant_label_snapshot="Obsidian Black / L",
            sku_snapshot="SQ-ADM-BLK-L",
            quantity=2,
            unit_price_paise=150000,
            line_total_paise=300000,
        )
    )
    await sqlite_session.commit()

    admin_headers = {
        "Authorization": f"Bearer {create_access_token(admin.id, admin.role)}"
    }
    cust_headers = {
        "Authorization": f"Bearer {create_access_token(customer.id, customer.role)}"
    }

    app = create_app()

    async def _override_db():
        yield sqlite_session

    app.dependency_overrides[get_db_session] = _override_db

    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as client:
        # 1. RBAC blocks regular customer from admin endpoints
        denied = await client.get(
            "/api/v1/admin/analytics/overview", headers=cust_headers
        )
        assert denied.status_code == 403

        # 2. Overview & Sales series analytics
        ov = await client.get(
            "/api/v1/admin/analytics/overview", headers=admin_headers
        )
        assert ov.status_code == 200
        ov_data = ov.json()["data"]
        assert ov_data["total_revenue_paise"] == 300000
        assert ov_data["total_orders"] == 1
        assert ov_data["low_stock_sku_count"] == 1

        series = await client.get(
            "/api/v1/admin/analytics/sales-series?granularity=daily",
            headers=admin_headers,
        )
        assert series.status_code == 200
        assert len(series.json()["data"]["top_skus"]) == 1

        # 3. Advance order status & attach AWB
        upd_ord = await client.patch(
            "/api/v1/admin/orders/SQ-2026-ADM001/status",
            headers=admin_headers,
            json={
                "order_status": "shipped",
                "courier_name": "Bluedart",
                "tracking_number": "BD987654321",
            },
        )
        assert upd_ord.status_code == 200
        assert upd_ord.json()["data"]["order_status"] == "shipped"
        assert upd_ord.json()["data"]["tracking_number"] == "BD987654321"

        # 4. Discounts CRUD
        disc = await client.post(
            "/api/v1/admin/discounts",
            headers=admin_headers,
            json={
                "code": "FEST15",
                "discount_type": "percentage",
                "value": 15,
                "min_order_paise": 99900,
            },
        )
        assert disc.status_code == 201
        disc_id = disc.json()["data"]["id"]

        toggled = await client.patch(
            f"/api/v1/admin/discounts/{disc_id}",
            headers=admin_headers,
            json={"is_active": False},
        )
        assert toggled.status_code == 200
        assert toggled.json()["data"]["is_active"] is False

        # 5. Customer directory & role escalation guard (only super_admin can change roles)
        cust_list = await client.get(
            "/api/v1/admin/customers?q=Meera", headers=admin_headers
        )
        assert cust_list.status_code == 200
        assert cust_list.json()["data"][0]["total_spent_paise"] == 300000

        role_denied = await client.patch(
            f"/api/v1/admin/customers/{customer.id}/status",
            headers=admin_headers,
            json={"role": "admin"},
        )
        assert role_denied.status_code == 403

        # 6. Bulk order quote & production progression
        bulk = await client.post(
            "/api/v1/bulk-orders",
            headers=cust_headers,
            json={
                "organization_name": "TechFest Design",
                "contact_name": "Meera Nair",
                "contact_email": "cust@square.in",
                "contact_phone": "+919876543210",
                "blank_product_id": str(prod.id),
                "size_breakdown": {"M": 15, "L": 15},
                "total_quantity": 30,
            },
        )
        assert bulk.status_code == 201
        req_num = bulk.json()["data"]["request_number"]

        quoted = await client.post(
            f"/api/v1/admin/bulk-orders/{req_num}/quotes",
            headers=admin_headers,
            json={"unit_price_paise": 98000, "setup_fee_paise": 0, "valid_days": 14},
        )
        assert quoted.status_code == 201
        assert quoted.json()["data"]["status"] == "quoted"

        in_prod = await client.patch(
            f"/api/v1/admin/bulk-orders/{req_num}/status",
            headers=admin_headers,
            json={"status": "in_production", "note": "Screens burned."},
        )
        assert in_prod.status_code == 200
        assert in_prod.json()["data"]["status"] == "in_production"
