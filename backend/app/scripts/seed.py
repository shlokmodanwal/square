"""Idempotent seed script for local development and staging environments."""

import asyncio
import os
from typing import TypedDict
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.database import AsyncSessionLocal
from app.core.logging import configure_logging, get_logger
from app.core.security import hash_password
from app.models import registry  # noqa: F401
from app.modules.admin.models import Discount
from app.modules.categories.models import Category
from app.modules.collections.models import Collection, ProductCollection
from app.modules.college_edition.models import College, CollegeEditionDrop
from app.modules.inventory.models import InventoryLevel
from app.modules.products.models import Product, ProductVariant
from app.modules.users.models import User

logger = get_logger(__name__)


async def seed_database(session: AsyncSession) -> None:
    """Populate initial catalogue, colleges, promo code, and admin account."""
    settings = get_settings()
    admin_email = os.getenv("SEED_ADMIN_EMAIL", "admin@square.studio")
    admin_password = os.getenv("SEED_ADMIN_PASSWORD")

    if settings.APP_ENV == "production" and (
        not admin_password or len(admin_password) < 12 or admin_password == "SquareAdmin#2026"
    ):
        raise RuntimeError(
            "SEED_ADMIN_PASSWORD (min 12 non-default characters) is required when seeding in production."
        )

    effective_password = admin_password or "SquareAdmin#2026"

    # 1. Super Admin
    existing_admin = (
        await session.execute(select(User).where(User.email == admin_email))
    ).scalar_one_or_none()
    if existing_admin is None:
        session.add(
            User(
                email=admin_email,
                password_hash=hash_password(effective_password),
                full_name="SQUARE Ops Admin",
                role="super_admin",
                is_verified=True,
            )
        )

    # 2. Categories
    cat_oversized = (
        await session.execute(
            select(Category).where(Category.slug == "oversized-tees")
        )
    ).scalar_one_or_none()
    if cat_oversized is None:
        cat_oversized = Category(
            name="Oversized Tees",
            slug="oversized-tees",
            description="240–280 GSM heavyweight dropped-shoulder silhouettes.",
            sort_order=1,
        )
        session.add(cat_oversized)
        await session.flush()

    # 3. Collection
    col_monolith = (
        await session.execute(
            select(Collection).where(Collection.slug == "monolith-drop")
        )
    ).scalar_one_or_none()
    if col_monolith is None:
        col_monolith = Collection(
            title="Monolith Drop 01",
            slug="monolith-drop",
            subtitle="Architectural Heavyweight Streetwear",
            is_limited_drop=True,
        )
        session.add(col_monolith)
        await session.flush()

    # 4. College Edition
    iitb = (
        await session.execute(select(College).where(College.short_code == "IITB"))
    ).scalar_one_or_none()
    if iitb is None:
        iitb = College(
            name="IIT Bombay",
            short_code="IITB",
            slug="iit-bombay",
            city="Mumbai",
            state="Maharashtra",
            accent_hex="#C6F135",
        )
        session.add(iitb)
        await session.flush()

    drop_iitb = (
        await session.execute(
            select(CollegeEditionDrop).where(
                CollegeEditionDrop.slug == "iitb-mood-indigo-26"
            )
        )
    ).scalar_one_or_none()
    if drop_iitb is None:
        drop_iitb = CollegeEditionDrop(
            college_id=iitb.id,
            title="Mood Indigo '26 Capsule",
            slug="iitb-mood-indigo-26",
            batch_year=2026,
        )
        session.add(drop_iitb)
        await session.flush()

    # 5. Ready-Made & Customizable Blank Products
    class SeedProduct(TypedDict):
        title: str
        slug: str
        sku_prefix: str
        description: str
        fabric_gsm: int
        fit_type: str
        base_price_paise: int
        is_customizable_blank: bool
        college_drop_id: UUID | None

    seed_products: list[SeedProduct] = [
        {
            "title": "Monolith 01 Oversized Tee",
            "slug": "monolith-heavy-oversized-tee",
            "sku_prefix": "SQ-MON",
            "description": "260 GSM combed French Terry with dropped shoulders.",
            "fabric_gsm": 260,
            "fit_type": "oversized",
            "base_price_paise": 149900,
            "is_customizable_blank": False,
            "college_drop_id": None,
        },
        {
            "title": "Campus Crest Edition Tee",
            "slug": "iit-b-founder-campus-tee",
            "sku_prefix": "SQ-IITB",
            "description": "Official College Edition capsule with high-density ink.",
            "fabric_gsm": 240,
            "fit_type": "boxy",
            "base_price_paise": 129900,
            "is_customizable_blank": False,
            "college_drop_id": drop_iitb.id,
        },
        {
            "title": "Studio 280 Heavy Blank",
            "slug": "studio-heavyweight-blank",
            "sku_prefix": "SQ-BLK280",
            "description": "Pre-shrunk 280 GSM blank engineered for DTG, Puff & Screen prints.",
            "fabric_gsm": 280,
            "fit_type": "boxy",
            "base_price_paise": 99900,
            "is_customizable_blank": True,
            "college_drop_id": None,
        },
    ]

    for p_data in seed_products:
        existing_p = (
            await session.execute(
                select(Product).where(Product.slug == str(p_data["slug"]))
            )
        ).scalar_one_or_none()
        if existing_p is not None:
            continue

        product = Product(
            category_id=cat_oversized.id,
            college_drop_id=p_data["college_drop_id"],
            title=p_data["title"],
            slug=p_data["slug"],
            sku_prefix=p_data["sku_prefix"],
            description=p_data["description"],
            fabric_gsm=p_data["fabric_gsm"],
            fit_type=p_data["fit_type"],
            base_price_paise=p_data["base_price_paise"],
            is_customizable_blank=p_data["is_customizable_blank"],
            status="active",
        )
        session.add(product)
        await session.flush()

        session.add(
            ProductCollection(
                product_id=product.id, collection_id=col_monolith.id, sort_order=0
            )
        )

        for color_name, color_hex, c_code in [
            ("Obsidian Black", "#171717", "BLK"),
            ("Warm Bone", "#F8F7F4", "BON"),
        ]:
            for size in ("M", "L", "XL"):
                variant = ProductVariant(
                    product_id=product.id,
                    sku=f"{p_data['sku_prefix']}-{c_code}-{size}",
                    size=size,
                    color_name=color_name,
                    color_hex=color_hex,
                )
                session.add(variant)
                await session.flush()
                session.add(
                    InventoryLevel(
                        variant_id=variant.id,
                        quantity_on_hand=30,
                        quantity_reserved=0,
                    )
                )

    # 6. Promo Code
    existing_disc = (
        await session.execute(select(Discount).where(Discount.code == "CAMPUS20"))
    ).scalar_one_or_none()
    if existing_disc is None:
        session.add(
            Discount(
                code="CAMPUS20",
                discount_type="percentage",
                value=20,
                min_order_paise=99900,
                max_discount_paise=50000,
                is_active=True,
            )
        )

    await session.commit()
    logger.info("database_seed_completed")


async def main() -> None:
    configure_logging("INFO")
    async with AsyncSessionLocal() as session:
        await seed_database(session)


if __name__ == "__main__":
    asyncio.run(main())
