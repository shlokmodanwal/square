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
from app.models.types import JSONBType, TextArrayType, UUIDType


class CustomDesignTemplate(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "custom_design_templates"

    product_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType,
        ForeignKey("products.id", ondelete="CASCADE"),
        unique=True,
        nullable=False,
    )
    print_methods: Mapped[list[str]] = mapped_column(TextArrayType, nullable=False)
    front_zone_json: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)
    back_zone_json: Mapped[dict[str, Any] | None] = mapped_column(
        JSONBType, nullable=True
    )
    sleeve_zone_json: Mapped[dict[str, Any] | None] = mapped_column(
        JSONBType, nullable=True
    )
    base_print_fee_paise: Mapped[int] = mapped_column(
        BigInteger, nullable=False, server_default="25000"
    )
    extra_side_fee_paise: Mapped[int] = mapped_column(
        BigInteger, nullable=False, server_default="15000"
    )
    text_layer_fee_paise: Mapped[int] = mapped_column(
        BigInteger, nullable=False, server_default="5000"
    )


class CustomDesign(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "custom_designs"
    __table_args__ = (
        CheckConstraint(
            "calculated_unit_price_paise > 0", name="positive_custom_unit_price"
        ),
        CheckConstraint(
            "approval_status IN ('draft','pending_review','approved',"
            "'changes_requested','rejected')",
            name="valid_approval_status",
        ),
        Index("ix_custom_designs_user", "user_id"),
        Index("ix_custom_designs_approval", "approval_status", "created_at"),
    )

    user_id: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    session_token: Mapped[str | None] = mapped_column(String(64), nullable=True)
    blank_variant_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("product_variants.id", ondelete="RESTRICT"), nullable=False
    )
    title: Mapped[str] = mapped_column(
        String(140), nullable=False, server_default="Untitled Design"
    )
    print_method: Mapped[str] = mapped_column(
        String(24), nullable=False, server_default="DTG"
    )
    design_spec_json: Mapped[dict[str, Any]] = mapped_column(JSONBType, nullable=False)
    preview_front_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    preview_back_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    calculated_unit_price_paise: Mapped[int] = mapped_column(
        BigInteger, nullable=False
    )
    approval_status: Mapped[str] = mapped_column(
        String(30), nullable=False, server_default="draft"
    )

    assets: Mapped[list["CustomDesignAsset"]] = relationship(
        back_populates="custom_design", cascade="all, delete-orphan"
    )
    approvals: Mapped[list["CustomDesignApproval"]] = relationship(
        back_populates="custom_design", cascade="all, delete-orphan"
    )


class CustomDesignAsset(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "custom_design_assets"

    custom_design_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("custom_designs.id", ondelete="CASCADE"), nullable=False
    )
    cloudinary_public_id: Mapped[str] = mapped_column(Text, nullable=False)
    original_url: Mapped[str] = mapped_column(Text, nullable=False)
    mime_type: Mapped[str] = mapped_column(String(40), nullable=False)
    width_px: Mapped[int] = mapped_column(Integer, nullable=False)
    height_px: Mapped[int] = mapped_column(Integer, nullable=False)
    dpi: Mapped[int | None] = mapped_column(Integer, nullable=True)
    file_size_bytes: Mapped[int] = mapped_column(BigInteger, nullable=False)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    custom_design: Mapped["CustomDesign"] = relationship(back_populates="assets")


class CustomDesignApproval(Base, UUIDPrimaryKeyMixin):
    __tablename__ = "custom_design_approvals"

    custom_design_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("custom_designs.id", ondelete="CASCADE"), nullable=False
    )
    reviewer_id: Mapped[uuid.UUID | None] = mapped_column(
        UUIDType, ForeignKey("users.id", ondelete="SET NULL"), nullable=True
    )
    decision: Mapped[str] = mapped_column(String(30), nullable=False)
    feedback: Mapped[str | None] = mapped_column(Text, nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), nullable=False, server_default=func.now()
    )

    custom_design: Mapped["CustomDesign"] = relationship(back_populates="approvals")
