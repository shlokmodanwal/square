import secrets
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenError, NotFoundError, SquareError
from app.modules.custom_designs.models import (
    CustomDesign,
    CustomDesignApproval,
    CustomDesignAsset,
    CustomDesignTemplate,
)
from app.modules.custom_designs.repository import CustomDesignRepository
from app.modules.custom_designs.schemas import (
    CustomBlankProductResponse,
    CustomDesignCreateRequest,
    CustomDesignQuoteRequest,
    CustomDesignQuoteResponse,
    CustomDesignReviewRequest,
    CustomDesignTemplateResponse,
    CustomDesignUpdateRequest,
    DesignLayerSpec,
)
from app.modules.notifications.service import NotificationsService
from app.modules.products.models import Product, ProductVariant
from app.modules.products.repository import ProductRepository
from app.modules.products.schemas import ProductVariantResponse
from app.modules.users.models import User
from app.utils.pagination import clamp_pagination

PRINT_METHOD_SURCHARGE_PAISE: dict[str, int] = {
    "DTG": 0,
    "SCREEN": 5000,
    "PUFF": 12000,
    "EMBROIDERY": 18000,
}

DEFAULT_FRONT_ZONE = {"x": 28, "y": 24, "width": 44, "height": 50, "max_dpi": 300}
DEFAULT_BACK_ZONE = {"x": 28, "y": 22, "width": 44, "height": 52, "max_dpi": 300}


class CustomDesignsService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = CustomDesignRepository(session)
        self.products = ProductRepository(session)

    async def list_blanks(self) -> list[CustomBlankProductResponse]:
        blanks = await self.repo.list_customizable_blanks()
        if not blanks:
            return []
        templates_map = await self.repo.get_templates_by_product_ids(
            [p.id for p in blanks]
        )
        variant_ids = [v.id for p in blanks for v in p.variants]
        stock_map = await self.products.get_available_stock_map(variant_ids)

        result: list[CustomBlankProductResponse] = []
        for blank in blanks:
            tpl = templates_map.get(blank.id)
            tpl_dto = (
                CustomDesignTemplateResponse.model_validate(tpl)
                if tpl is not None
                else CustomDesignTemplateResponse(
                    product_id=blank.id,
                    print_methods=["DTG", "SCREEN", "PUFF", "EMBROIDERY"],
                    front_zone_json=DEFAULT_FRONT_ZONE,
                    back_zone_json=DEFAULT_BACK_ZONE,
                    sleeve_zone_json=None,
                    base_print_fee_paise=25000,
                    extra_side_fee_paise=15000,
                    text_layer_fee_paise=5000,
                )
            )
            variant_dtos = [
                ProductVariantResponse(
                    id=v.id,
                    sku=v.sku,
                    size=v.size,
                    color_name=v.color_name,
                    color_hex=v.color_hex,
                    price_override_paise=v.price_override_paise,
                    weight_grams=v.weight_grams,
                    is_active=v.is_active,
                    available_quantity=stock_map.get(v.id, 0),
                )
                for v in blank.variants
                if v.is_active
            ]
            result.append(
                CustomBlankProductResponse(
                    id=blank.id,
                    title=blank.title,
                    slug=blank.slug,
                    description=blank.description,
                    fabric_gsm=blank.fabric_gsm,
                    fit_type=blank.fit_type,
                    base_price_paise=blank.base_price_paise,
                    variants=variant_dtos,
                    template=tpl_dto,
                )
            )
        return result

    async def quote_design(
        self, payload: CustomDesignQuoteRequest
    ) -> CustomDesignQuoteResponse:
        variant, product, template = await self._resolve_blank_and_template(
            payload.blank_variant_id
        )
        return self._compute_quote(
            variant=variant,
            product=product,
            template=template,
            print_method=payload.print_method,
            layers=payload.layers,
            quantity=payload.quantity,
        )

    async def create_design(
        self,
        payload: CustomDesignCreateRequest,
        *,
        user: User | None,
        guest_token: str | None,
    ) -> CustomDesign:
        variant, product, template = await self._resolve_blank_and_template(
            payload.blank_variant_id
        )
        quote = self._compute_quote(
            variant=variant,
            product=product,
            template=template,
            print_method=payload.print_method,
            layers=payload.layers,
            quantity=1,
        )

        session_tok = (
            None
            if user is not None
            else (guest_token or f"sqd_{secrets.token_urlsafe(16)}")
        )

        design = CustomDesign(
            user_id=user.id if user else None,
            session_token=session_tok,
            blank_variant_id=variant.id,
            title=payload.title.strip(),
            print_method=payload.print_method,
            design_spec_json={
                "layers": [layer.model_dump() for layer in payload.layers]
            },
            preview_front_url=payload.preview_front_url,
            preview_back_url=payload.preview_back_url,
            calculated_unit_price_paise=quote.unit_price_paise,
            approval_status="draft",
        )
        self.session.add(design)
        await self.session.flush()

        for asset_in in payload.assets:
            self.session.add(
                CustomDesignAsset(
                    custom_design_id=design.id,
                    cloudinary_public_id=asset_in.cloudinary_public_id,
                    original_url=asset_in.original_url,
                    mime_type=asset_in.mime_type,
                    width_px=asset_in.width_px,
                    height_px=asset_in.height_px,
                    dpi=asset_in.dpi,
                    file_size_bytes=asset_in.file_size_bytes,
                )
            )

        await self.session.commit()
        detailed = await self.repo.get_detailed(design.id)
        assert detailed is not None
        return detailed

    async def list_my_designs(
        self, user: User, *, page: int = 1, page_size: int = 20
    ) -> tuple[list[CustomDesign], int, int, int]:
        bounds = clamp_pagination(page, page_size)
        items, total = await self.repo.list_for_user(
            user.id, offset=bounds.offset, limit=bounds.page_size
        )
        return items, total, bounds.page, bounds.page_size

    async def get_design(
        self,
        design_id: UUID,
        *,
        user: User | None,
        guest_token: str | None,
    ) -> CustomDesign:
        design = await self.repo.get_detailed(design_id)
        if design is None:
            raise NotFoundError("Custom design not found.")
        self._assert_can_read(design, user=user, guest_token=guest_token)
        return design

    async def update_design(
        self,
        design_id: UUID,
        payload: CustomDesignUpdateRequest,
        *,
        user: User | None,
        guest_token: str | None,
    ) -> CustomDesign:
        design = await self.repo.get_detailed(design_id)
        if design is None:
            raise NotFoundError("Custom design not found.")
        self._assert_can_edit(design, user=user, guest_token=guest_token)

        if design.approval_status not in ("draft", "changes_requested"):
            raise SquareError(
                f"Cannot edit design in '{design.approval_status}' status."
            )

        target_variant_id = payload.blank_variant_id or design.blank_variant_id
        target_method = payload.print_method or design.print_method
        raw_layers = (
            payload.layers
            if payload.layers is not None
            else [
                DesignLayerSpec.model_validate(item)
                for item in design.design_spec_json.get("layers", [])
            ]
        )

        variant, product, template = await self._resolve_blank_and_template(
            target_variant_id
        )
        quote = self._compute_quote(
            variant=variant,
            product=product,
            template=template,
            print_method=target_method,
            layers=raw_layers,
            quantity=1,
        )

        design.blank_variant_id = variant.id
        design.print_method = target_method
        if payload.title is not None:
            design.title = payload.title.strip()
        if payload.layers is not None:
            design.design_spec_json = {
                "layers": [layer.model_dump() for layer in payload.layers]
            }
        if payload.preview_front_url is not None:
            design.preview_front_url = payload.preview_front_url
        if payload.preview_back_url is not None:
            design.preview_back_url = payload.preview_back_url
        design.calculated_unit_price_paise = quote.unit_price_paise

        await self.session.commit()
        refreshed = await self.repo.get_detailed(design.id)
        assert refreshed is not None
        return refreshed

    async def submit_for_review(
        self,
        design_id: UUID,
        *,
        user: User | None,
        guest_token: str | None,
    ) -> CustomDesign:
        design = await self.repo.get_detailed(design_id)
        if design is None:
            raise NotFoundError("Custom design not found.")
        self._assert_can_edit(design, user=user, guest_token=guest_token)

        if design.approval_status not in ("draft", "changes_requested"):
            raise SquareError(
                f"Design in '{design.approval_status}' status cannot be submitted."
            )
        design.approval_status = "pending_review"
        await self.session.commit()
        refreshed = await self.repo.get_detailed(design.id)
        assert refreshed is not None
        return refreshed

    async def review_design(
        self,
        design_id: UUID,
        payload: CustomDesignReviewRequest,
        *,
        reviewer: User,
    ) -> CustomDesign:
        design = await self.repo.get_detailed(design_id)
        if design is None:
            raise NotFoundError("Custom design not found.")
        if design.approval_status not in ("pending_review", "changes_requested"):
            raise SquareError(
                f"Design in '{design.approval_status}' status is not awaiting review."
            )

        design.approval_status = payload.decision
        self.session.add(
            CustomDesignApproval(
                custom_design_id=design.id,
                reviewer_id=reviewer.id,
                decision=payload.decision,
                feedback=payload.feedback,
            )
        )

        if design.user_id is not None:
            await NotificationsService(self.session).record_notification(
                user_id=design.user_id,
                event_type="custom_design_reviewed",
                title=f"Design '{design.title}' {payload.decision.replace('_', ' ')}",
                body=payload.feedback
                or f"Your custom design review status is now {payload.decision}.",
                metadata_json={"custom_design_id": str(design.id)},
            )

        await self.session.commit()
        refreshed = await self.repo.get_detailed(design.id)
        assert refreshed is not None
        return refreshed

    async def _resolve_blank_and_template(
        self, blank_variant_id: UUID
    ) -> tuple[ProductVariant, Product, CustomDesignTemplate | None]:
        variant = await self.products.get_variant_by_id(blank_variant_id)
        if variant is None or not variant.is_active:
            raise NotFoundError("Selected blank garment variant is unavailable.")
        product = await self.products.get_by_id(variant.product_id)
        if product is None or not product.is_customizable_blank:
            raise SquareError("Selected garment is not a customizable blank.")
        template = await self.repo.get_template_for_product(product.id)
        return variant, product, template

    @staticmethod
    def _compute_quote(
        *,
        variant: ProductVariant,
        product: Product,
        template: CustomDesignTemplate | None,
        print_method: str,
        layers: list[DesignLayerSpec],
        quantity: int,
    ) -> CustomDesignQuoteResponse:
        blank_price = (
            variant.price_override_paise
            if variant.price_override_paise is not None
            else product.base_price_paise
        )
        base_fee = template.base_print_fee_paise if template else 25000
        extra_side_fee = template.extra_side_fee_paise if template else 15000
        text_fee = template.text_layer_fee_paise if template else 5000

        sides_used = {layer.side for layer in layers}
        extra_sides = max(0, len(sides_used) - 1)
        text_count = sum(1 for layer in layers if layer.layer_type == "text")

        method_surcharge = PRINT_METHOD_SURCHARGE_PAISE.get(print_method, 0)
        extra_sides_total = extra_sides * extra_side_fee
        text_total = text_count * text_fee

        unit_price = (
            blank_price + base_fee + method_surcharge + extra_sides_total + text_total
        )
        return CustomDesignQuoteResponse(
            blank_price_paise=blank_price,
            base_print_fee_paise=base_fee,
            method_surcharge_paise=method_surcharge,
            extra_sides_fee_paise=extra_sides_total,
            text_layers_fee_paise=text_total,
            unit_price_paise=unit_price,
            quantity=quantity,
            total_price_paise=unit_price * quantity,
        )

    @staticmethod
    def _assert_can_read(
        design: CustomDesign, *, user: User | None, guest_token: str | None
    ) -> None:
        if user and user.role in ("admin", "super_admin", "designer_reviewer"):
            return
        if user and design.user_id == user.id:
            return
        if guest_token and design.session_token == guest_token:
            return
        raise ForbiddenError("You do not have access to this custom design.")

    @staticmethod
    def _assert_can_edit(
        design: CustomDesign, *, user: User | None, guest_token: str | None
    ) -> None:
        if user and design.user_id == user.id:
            return
        if guest_token and design.session_token == guest_token:
            return
        raise ForbiddenError("You do not have permission to modify this design.")
