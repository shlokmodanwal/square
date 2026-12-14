from datetime import datetime
from typing import Any, Literal
from urllib.parse import urlparse
from uuid import UUID

from pydantic import Field, field_validator

from app.modules.products.schemas import ProductVariantResponse
from app.schemas.common import BaseSchema

ALLOWED_ARTWORK_MIME_TYPES = {"image/png", "image/jpeg", "image/webp"}


def _validate_cloudinary_asset_url(value: str | None) -> str | None:
    if value is None:
        return None
    cleaned = value.strip()
    if not cleaned:
        return None
    parsed = urlparse(cleaned)
    if parsed.scheme != "https" or parsed.netloc.lower() != "res.cloudinary.com":
        raise ValueError("Artwork URLs must use HTTPS on res.cloudinary.com.")
    if parsed.path.lower().endswith(".svg"):
        raise ValueError("SVG artwork URLs are not permitted for custom printing.")
    return cleaned


class DesignLayerSpec(BaseSchema):
    id: str = Field(min_length=1, max_length=64)
    layer_type: Literal["artwork", "text"]
    side: Literal["front", "back", "sleeve"] = "front"
    x_percent: float = Field(default=50.0, ge=0.0, le=100.0)
    y_percent: float = Field(default=45.0, ge=0.0, le=100.0)
    scale: float = Field(default=1.0, ge=0.2, le=3.0)
    rotation_deg: float = Field(default=0.0, ge=-180.0, le=180.0)
    # Artwork fields
    asset_url: str | None = Field(default=None, max_length=512)
    cloudinary_public_id: str | None = Field(default=None, max_length=255)
    # Text fields
    text: str | None = Field(default=None, max_length=80)
    font_family: str | None = Field(default="Space Grotesk", max_length=60)
    color_hex: str | None = Field(default="#C6F135", pattern=r"^#[0-9A-Fa-f]{6}$")
    font_size_px: int | None = Field(default=24, ge=8, le=120)

    @field_validator("asset_url")
    @classmethod
    def check_asset_url(cls, value: str | None) -> str | None:
        return _validate_cloudinary_asset_url(value)


class CustomDesignAssetInput(BaseSchema):
    cloudinary_public_id: str = Field(min_length=1, max_length=255)
    original_url: str = Field(min_length=1, max_length=512)
    mime_type: Literal["image/png", "image/jpeg", "image/webp"]
    width_px: int = Field(gt=0, le=20000)
    height_px: int = Field(gt=0, le=20000)
    dpi: int | None = Field(default=None, gt=0, le=2400)
    file_size_bytes: int = Field(gt=0, le=10 * 1024 * 1024)

    @field_validator("original_url")
    @classmethod
    def check_original_url(cls, value: str) -> str:
        validated = _validate_cloudinary_asset_url(value)
        if not validated:
            raise ValueError("original_url is required.")
        return validated


class CustomDesignTemplateResponse(BaseSchema):
    id: UUID | None = None
    product_id: UUID
    print_methods: list[str]
    front_zone_json: dict[str, Any]
    back_zone_json: dict[str, Any] | None = None
    sleeve_zone_json: dict[str, Any] | None = None
    base_print_fee_paise: int
    extra_side_fee_paise: int
    text_layer_fee_paise: int


class CustomBlankProductResponse(BaseSchema):
    id: UUID
    title: str
    slug: str
    description: str
    fabric_gsm: int | None = None
    fit_type: str
    base_price_paise: int
    variants: list[ProductVariantResponse]
    template: CustomDesignTemplateResponse


class UploadSignatureRequest(BaseSchema):
    subfolder: str = Field(
        default="custom-designs",
        max_length=32,
        pattern=r"^[a-z0-9_-]{1,32}$",
    )


class UploadSignatureResponse(BaseSchema):
    cloud_name: str
    api_key: str
    timestamp: int
    folder: str
    allowed_formats: str
    signature: str
    upload_url: str


class CustomDesignQuoteRequest(BaseSchema):
    blank_variant_id: UUID
    print_method: Literal["DTG", "SCREEN", "PUFF", "EMBROIDERY"] = "DTG"
    layers: list[DesignLayerSpec] = Field(min_length=1, max_length=10)
    quantity: int = Field(default=1, ge=1, le=500)


class CustomDesignQuoteResponse(BaseSchema):
    blank_price_paise: int
    base_print_fee_paise: int
    method_surcharge_paise: int
    extra_sides_fee_paise: int
    text_layers_fee_paise: int
    unit_price_paise: int
    quantity: int
    total_price_paise: int


class CustomDesignCreateRequest(BaseSchema):
    blank_variant_id: UUID
    title: str = Field(default="Untitled Custom Tee", min_length=2, max_length=140)
    print_method: Literal["DTG", "SCREEN", "PUFF", "EMBROIDERY"] = "DTG"
    layers: list[DesignLayerSpec] = Field(min_length=1, max_length=10)
    preview_front_url: str | None = Field(default=None, max_length=512)
    preview_back_url: str | None = Field(default=None, max_length=512)
    assets: list[CustomDesignAssetInput] = Field(default_factory=list, max_length=5)

    @field_validator("preview_front_url", "preview_back_url")
    @classmethod
    def check_preview_urls(cls, value: str | None) -> str | None:
        return _validate_cloudinary_asset_url(value)


class CustomDesignUpdateRequest(BaseSchema):
    blank_variant_id: UUID | None = None
    title: str | None = Field(default=None, min_length=2, max_length=140)
    print_method: Literal["DTG", "SCREEN", "PUFF", "EMBROIDERY"] | None = None
    layers: list[DesignLayerSpec] | None = Field(default=None, min_length=1, max_length=10)
    preview_front_url: str | None = Field(default=None, max_length=512)
    preview_back_url: str | None = Field(default=None, max_length=512)

    @field_validator("preview_front_url", "preview_back_url")
    @classmethod
    def check_preview_urls(cls, value: str | None) -> str | None:
        return _validate_cloudinary_asset_url(value)


class CustomDesignReviewRequest(BaseSchema):
    decision: Literal["approved", "changes_requested", "rejected"]
    feedback: str | None = Field(default=None, max_length=1000)


class CustomDesignAssetResponse(BaseSchema):
    id: UUID
    cloudinary_public_id: str
    original_url: str
    mime_type: str
    width_px: int
    height_px: int
    dpi: int | None = None
    file_size_bytes: int
    created_at: datetime


class CustomDesignApprovalResponse(BaseSchema):
    id: UUID
    reviewer_id: UUID | None = None
    decision: str
    feedback: str | None = None
    created_at: datetime


class CustomDesignResponse(BaseSchema):
    id: UUID
    user_id: UUID | None = None
    session_token: str | None = None
    blank_variant_id: UUID
    title: str
    print_method: str
    design_spec_json: dict[str, Any]
    preview_front_url: str | None = None
    preview_back_url: str | None = None
    calculated_unit_price_paise: int
    approval_status: str
    created_at: datetime
    updated_at: datetime
    assets: list[CustomDesignAssetResponse] = Field(default_factory=list)
    approvals: list[CustomDesignApprovalResponse] = Field(default_factory=list)
