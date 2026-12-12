import uuid
from datetime import datetime

from sqlalchemy import (
    Boolean,
    DateTime,
    ForeignKey,
    Index,
    SmallInteger,
    String,
    Text,
    text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.models.base import Base, TimestampMixin, UUIDPrimaryKeyMixin
from app.models.types import UUIDType


class College(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "colleges"

    name: Mapped[str] = mapped_column(String(180), nullable=False)
    short_code: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    slug: Mapped[str] = mapped_column(String(180), unique=True, nullable=False)
    city: Mapped[str] = mapped_column(String(80), nullable=False)
    state: Mapped[str] = mapped_column(String(80), nullable=False)
    crest_image_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    accent_hex: Mapped[str | None] = mapped_column(String(7), nullable=True)
    is_verified: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("true")
    )

    drops: Mapped[list["CollegeEditionDrop"]] = relationship(
        back_populates="college", cascade="all, delete-orphan"
    )


class CollegeEditionDrop(Base, UUIDPrimaryKeyMixin, TimestampMixin):
    __tablename__ = "college_edition_drops"
    __table_args__ = (Index("ix_college_drops_college_id", "college_id"),)

    college_id: Mapped[uuid.UUID] = mapped_column(
        UUIDType, ForeignKey("colleges.id", ondelete="CASCADE"), nullable=False
    )
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    slug: Mapped[str] = mapped_column(String(180), unique=True, nullable=False)
    batch_year: Mapped[int | None] = mapped_column(SmallInteger, nullable=True)
    banner_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    drop_starts_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    drop_ends_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )
    is_active: Mapped[bool] = mapped_column(
        Boolean, nullable=False, server_default=text("true")
    )

    college: Mapped["College"] = relationship(back_populates="drops")
