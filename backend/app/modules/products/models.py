import uuid
from decimal import Decimal

from sqlalchemy import (
    BigInteger,
    Boolean,
    CheckConstraint,
    ForeignKey,
    Index,
    Integer,
    Numeric,
    SmallInteger,
    String,
    Text,
    UniqueConstraint,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.types import UUIDType


class Product(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "products"
    __table_args__ = (
        CheckConstraint("base_price_paise > 0", name="positive_base_price"),
        CheckConstraint(
            "compare_at_price_paise IS NULL OR compare_at_price_paise >= base_price_paise",
            name="valid_compare_at_price",
        ),
        CheckConstraint(
            "status IN ('draft', 'active', 'archived')",
            name="valid_product_status",
        ),
        CheckConstraint(
            "fit_type IN ('oversized', 'boxy', 'regular', 'relaxed')",
            name="valid_fit_type",
        ),
        Index("ix_products_category_status", "category_id", "status"),
        Index("ix_products_college_drop", "college_drop_id"),
        Index(
            "ix_products_custom_blank",
            "is_customizable_blank",
            postgresql_where=text("is_customizable_blank = true"),
        ),
    )

    category_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("categories.id", ondelete="RESTRICT"), nullable=False
    )
    college_drop_id: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType,
        ForeignKey("college_edition_drops.id", ondelete="SET NULL"),
        nullable=True,
    )
    title: Mapped[str] = mapped_column(String(180), nullable=False)
    slug: Mapped[str] = mapped_column(String(200), unique=True, nullable=False)
    sku_prefix: Mapped[str] = mapped_column(String(40), unique=True, nullable=False)
    description: Mapped[str] = mapped_column(Text, nullable=False)
    fabric_gsm: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    fit_type: Mapped[str] = mapped_column(
        String(40), nullable=False, server_default="oversized"
    )
    base_price_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)
    compare_at_price_paise: Mapped[int | None] = mapped_column(
        BigInteger, nullable=True
    )
    is_customizable_blank: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false")
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="draft"
    )
    avg_rating: Mapped[Decimal] = mapped_column(
        Numeric(3, 2), nullable=False, server_default="0.00"
    )
    review_count: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default="0"
    )

    variants: Mapped[list["ProductVariant"]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )
    images: Mapped[list["ProductImage"]] = relationship(
        back_populates="product", cascade="all, delete-orphan"
    )


class ProductVariant(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "product_variants"
    __table_args__ = (
        UniqueConstraint("product_id", "size", "color_name", name="uq_variant_combo"),
        CheckConstraint(
            "price_override_paise IS NULL OR price_override_paise > 0",
            name="positive_price_override",
        ),
        Index("ix_variants_product_id", "product_id"),
    )

    product_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("products.id", ondelete="CASCADE"), nullable=False
    )
    sku: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    size: Mapped[str] = mapped_column(String(16), nullable=False)
    color_name: Mapped[str] = mapped_column(String(50), nullable=False)
    color_hex: Mapped[str] = mapped_column(String(7), nullable=False)
    price_override_paise: Mapped[int | None] = mapped_column(BigInteger, nullable=True)
    weight_grams: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default="280"
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("true")
    )

    product: Mapped["Product"] = relationship(back_populates="variants")


class ProductImage(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "product_images"
    __table_args__ = (Index("ix_product_images_product_id", "product_id"),)

    product_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("products.id", ondelete="CASCADE"), nullable=False
    )
    variant_color: Mapped[str | None] = mapped_column(String(50), nullable=True)
    cloudinary_public_id: Mapped[str] = mapped_column(Text, nullable=False)
    url: Mapped[str] = mapped_column(Text, nullable=False)
    alt_text: Mapped[str | None] = mapped_column(String(200), nullable=True)
    sort_order: Mapped[int] = mapped_column(
        Integer, nullable=False, server_default="0"
    )
    is_primary: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("false")
    )

    product: Mapped["Product"] = relationship(back_populates="images")
