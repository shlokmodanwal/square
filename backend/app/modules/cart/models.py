import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.types import UUIDType


class Cart(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "carts"
    __table_args__ = (
        CheckConstraint(
            "user_id IS NOT NULL OR guest_token IS NOT NULL",
            name="cart_owner_required",
        ),
    )

    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType,
        ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=True,
    )
    guest_token: Mapped[str | None] = mapped_column(
        String(64), unique=True, nullable=True
    )
    expires_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    items: Mapped[list["CartItem"]] = relationship(
        back_populates="cart", cascade="all, delete-orphan"
    )


class CartItem(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "cart_items"
    __table_args__ = (
        CheckConstraint("quantity > 0", name="positive_cart_qty"),
        CheckConstraint(
            "(item_type = 'ready_made' AND custom_design_id IS NULL) OR "
            "(item_type = 'custom_print' AND custom_design_id IS NOT NULL)",
            name="valid_cart_item_type",
        ),
    )

    cart_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("carts.id", ondelete="CASCADE"), nullable=False
    )
    item_type: Mapped[str] = mapped_column(
        String(20), nullable=False, server_default="ready_made"
    )
    variant_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("product_variants.id", ondelete="CASCADE"), nullable=False
    )
    custom_design_id: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType, ForeignKey("custom_designs.id", ondelete="CASCADE"), nullable=True
    )
    quantity: Mapped[int] = mapped_column(Integer, nullable=False, server_default="1")

    cart: Mapped["Cart"] = relationship(back_populates="items")
