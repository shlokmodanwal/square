import uuid
from datetime import date, datetime
from typing import Any

from sqlalchemy import (
    BigInteger,
    CheckConstraint,
    Date,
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


class BulkOrderRequest(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "bulk_order_requests"
    __table_args__ = (
        CheckConstraint("total_quantity >= 15", name="bulk_moq_min_15"),
        CheckConstraint(
            "status IN ('submitted','under_review','quoted','quote_accepted',"
            "'in_production','quality_check','dispatched','completed','cancelled')",
            name="valid_bulk_status",
        ),
        Index("ix_bulk_orders_status", "status", "created_at"),
    )

    request_number: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    organization_name: Mapped[str] = mapped_column(String(160), nullable=False)
    contact_name: Mapped[str] = mapped_column(String(120), nullable=False)
    contact_email: Mapped[str] = mapped_column(CITextType, nullable=False)
    contact_phone: Mapped[str] = mapped_column(String(20), nullable=False)
    blank_product_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("products.id", ondelete="RESTRICT"), nullable=False
    )
    custom_design_id: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType, ForeignKey("custom_designs.id", ondelete="SET NULL"), nullable=True
    )
    size_breakdown_json: Mapped[dict[str, Any]] = mapped_column(
        JSONBType, nullable=False
    )
    total_quantity: Mapped[int] = mapped_column(Integer, nullable=False)
    target_delivery_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    notes: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(
        String(30), nullable=False, server_default="submitted"
    )

    quotes: Mapped[list["BulkOrderQuote"]] = relationship(
        back_populates="bulk_order", cascade="all, delete-orphan"
    )


class BulkOrderQuote(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "bulk_order_quotes"

    bulk_order_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType,
        ForeignKey("bulk_order_requests.id", ondelete="CASCADE"),
        nullable=False,
    )
    version: Mapped[int] = mapped_column(Integer, nullable=False)
    unit_price_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)
    setup_fee_paise: Mapped[int] = mapped_column(
        BigInteger, nullable=False, server_default="0"
    )
    total_paise: Mapped[int] = mapped_column(BigInteger, nullable=False)
    valid_until: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False
    )
    status: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="sent"
    )
    created_by: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    bulk_order: Mapped["BulkOrderRequest"] = relationship(back_populates="quotes")


class BulkOrderStatusHistory(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "bulk_order_status_history"

    bulk_order_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType,
        ForeignKey("bulk_order_requests.id", ondelete="CASCADE"),
        nullable=False,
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
