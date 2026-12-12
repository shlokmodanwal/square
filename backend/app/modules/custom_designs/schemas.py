from datetime import datetime
from typing import Any, Literal
from uuid import UUID

from pydantic import Field

from app.modules.products.schemas import ProductVariantResponse
from app.schemas.common import BaseSchema


class DesignLayerSpec(BaseSchema):
    id: str = Field(min_length=1, max_length=64)
    layer_type: Literal["artwork", "text"]
    side: Literal["front", "back", "sleeve"] = "front"
    x_percent: float = Field(default=50.0, ge=0.0, le=100.0)
    y_percent: float = Field(default=45.0, ge=0.0, le=100.0)
    scale: float = Field(default=1.0, ge=0.2, le=3.0)
    rotation_deg: float = Field(default=0.0, ge=-180.0, le=180.0)
    # Artwork fields
    asset_url: str | None = None
    cloudinary_public_id: str | None = None
    # Text fields
    text: str | None = Field(default=None, max_length=80)
    font_family: str | None = Field(default="Space Grotesk", max_length=60)
    color_hex: str | None = Field(default="#C6F135", pattern=r"^#[0-9A-Fa-f]{6}$")
    font_size_px: int | None = Field(default=24, ge=8, le=120)


class CustomDesignAssetInput(BaseSchema):
    cloudinary_public_id: str = Field(min_length=1)
    original_url: str = Field(min_length=1)
    mime_type: str = Field(min_length=3, max_length=40)
    width_px: int = Field(gt=0)
    height_px: int = Field(gt=0)
    dpi: int | None = Field(default=None, gt=0)
    file_size_bytes: int = Field(gt=0)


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
    subfolder: str = Field(default="custom-designs", max_length=60)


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
    layers: list[DesignLayerSpec] = Field(min_length=1)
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
    layers: list[DesignLayerSpec] = Field(min_length=1)
    preview_front_url: str | None = None
    preview_back_url: str | None = None
    assets: list[CustomDesignAssetInput] = Field(default_factory=list)


class CustomDesignUpdateRequest(BaseSchema):
    blank_variant_id: UUID | None = None
    title: str | None = Field(default=None, min_length=2, max_length=140)
    print_method: Literal["DTG", "SCREEN", "PUFF", "EMBROIDERY"] | None = None
    layers: list[DesignLayerSpec] | None = Field(default=None, min_length=1)
    preview_front_url: str | None = None
    preview_back_url: str | None = None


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
    assets: list[CustomDesignAssetResponse] = []
    approvals: list[CustomDesignApprovalResponse] = []
