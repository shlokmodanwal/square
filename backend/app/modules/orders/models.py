import uuid
from datetime import datetime
from typing import Any

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    func,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.types import CITextType, JSONBType, UUIDType


class Order(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "orders"
    __table_args__ = (
        CheckConstraint("total_paise >= 0", name="non_negative_order_total"),
        CheckConstraint(
            "order_status IN ('pending_payment','confirmed','in_print_queue',"
            "'printing','quality_check','packed','shipped','delivered','cancelled','refunded')",
            name="valid_order_status",
        ),
        CheckConstraint(
            "payment_status IN ('pending','authorized','captured','failed','refunded')",
            name="valid_payment_status",
        ),
        Index("ix_orders_user_created", "user_id", "created_at"),
        Index("ix_orders_status_created", "order_status", "created_at"),
    )

    order_number: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    idempotency_key: Mapped[str] = mapped_column(
        String(80), unique=True, nullable=False
    )
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    guest_email: Mapped[str | None] = mapped_column(CITextType, nullable=True)
    discount_id: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType, ForeignKey("discounts.id", ondelete="SET NULL"), nullable=True
    )
    subtotal_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)
    discount_paise: Mapped[int] = mapped_column(
        BigInteger, nullable=False, server_default="0"
    )
    shipping_paise: Mapped[int] = mapped_column(
        BigInteger, nullable=False, server_default="0"
    )
    tax_paise: Mapped[int] = mapped_column(
        BigInteger, nullable=False, server_default="0"
    )
    total_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)
    currency: Mapped[str] = mapped_column(
        String(3), nullable=False, server_default="INR"
    )
    shipping_address_snapshot: Mapped[dict[str, Any]] = mapped_column(
        JSONBType, nullable=False
    )
    order_status: Mapped[str] = mapped_column(
        String(30), nullable=False, server_default="pending_payment"
    )
    payment_status: Mapped[str] = mapped_column(
        String(24), nullable=False, server_default="pending"
    )
    tracking_number: Mapped[str | None] = mapped_column(String(80), nullable=True)
    courier_name: Mapped[str | None] = mapped_column(String(60), nullable=True)

    items: Mapped[list["OrderItem"]] = relationship(
        back_populates="order", cascade="all, delete-orphan"
    )
    status_history: Mapped[list["OrderStatusHistory"]] = relationship(
        back_populates="order", cascade="all, delete-orphan"
    )


class OrderItem(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "order_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="positive_order_item_qty"),
        Index("ix_order_items_order_id", "order_id"),
    )

    order_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False
    )
    item_type: Mapped[str] = mapped_column(String(20), nullable=False)
    variant_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("product_variants.id", ondelete="RESTRICT"), nullable=False
    )
    custom_design_id: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType, ForeignKey("custom_designs.id", ondelete="SET NULL"), nullable=True
    )
    product_title_snapshot: Mapped[str] = mapped_column(String(180), nullable=False)
    variant_label_snapshot: Mapped[str] = mapped_column(String(80), nullable=False)
    sku_snapshot: Mapped[str] = mapped_column(String(64), nullable=False)
    design_snapshot_json: Mapped[dict[str, Any] | None] = mapped_column(
        JSONBType, nullable=True
    )
    quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)
    line_total_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)
    production_status: Mapped[str] = mapped_column(
        String(30), nullable=False, server_default="pending"
    )

    order: Mapped["Order"] = relationship(back_populates="items")


class OrderStatusHistory(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "order_status_history"

    order_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("orders.id", ondelete="CASCADE"), nullable=False
    )
    from_status: Mapped[str | None] = mapped_column(String(30), nullable=True)
    to_status: Mapped[str] = mapped_column(String(30), nullable=False)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    changed_by: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    order: Mapped["Order"] = relationship(back_populates="status_history")
