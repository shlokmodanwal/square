import secrets
from datetime import UTC, datetime, timedelta
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.exceptions import (
    ForbiddenError,
    InsufficientStockError,
    NotFoundError,
    SquareError,
)
from app.modules.cart.models import Cart, CartItem
from app.modules.cart.repository import CartRepository
from app.modules.cart.schemas import (
    CartAddItemRequest,
    CartDiscountPreviewResponse,
    CartItemResponse,
    CartResponse,
    CartUpdateItemRequest,
)
from app.modules.custom_designs.models import CustomDesign
from app.modules.products.models import Product, ProductVariant
from app.modules.products.repository import ProductRepository


class CartService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = CartRepository(session)
        self.products = ProductRepository(session)

    async def _resolve_cart(
        self,
        *,
        user_id: UUID | None,
        guest_token: str | None,
        create_if_missing: bool = False,
    ) -> Cart | None:
        cart: Cart | None = None
        if user_id is not None:
            cart = await self.repo.get_by_user_id(user_id)
        elif guest_token:
            cart = await self.repo.get_by_guest_token(guest_token)

        if cart is None and create_if_missing:
            new_guest_token = (
                None
                if user_id is not None
                else (guest_token or f"sqg_{secrets.token_urlsafe(24)}")
            )
            cart = Cart(
                user_id=user_id,
                guest_token=new_guest_token,
                expires_at=datetime.now(UTC) + timedelta(days=30),
            )
            await self.repo.create(cart)
            # Re-fetch with items relationship loaded
            if user_id is not None:
                cart = await self.repo.get_by_user_id(user_id)
            elif new_guest_token:
                cart = await self.repo.get_by_guest_token(new_guest_token)

        return cart

    async def get_cart(
        self, *, user_id: UUID | None, guest_token: str | None
    ) -> CartResponse:
        cart = await self._resolve_cart(
            user_id=user_id, guest_token=guest_token, create_if_missing=False
        )
        if cart is None:
            return CartResponse(guest_token=guest_token)
        return await self._hydrate_cart(cart)

    async def add_item(
        self,
        payload: CartAddItemRequest,
        *,
        user_id: UUID | None,
        guest_token: str | None,
    ) -> CartResponse:
        if payload.item_type == "custom_print" and payload.custom_design_id is None:
            raise SquareError("custom_design_id is required for custom print items.")
        if payload.item_type == "ready_made" and payload.custom_design_id is not None:
            raise SquareError("ready_made items cannot reference a custom design.")

        variant = await self.products.get_variant_by_id(payload.variant_id)
        if variant is None or not variant.is_active:
            raise NotFoundError("Selected product variant is unavailable.")

        if payload.custom_design_id is not None:
            design = await self.session.get(CustomDesign, payload.custom_design_id)
            if design is None:
                raise NotFoundError("Custom design not found.")
            if design.approval_status == "rejected":
                raise SquareError("Rejected custom designs cannot be added to bag.")
            if user_id is not None:
                is_owner = design.user_id == user_id or (
                    design.user_id is None
                    and guest_token is not None
                    and design.session_token == guest_token
                )
                if not is_owner:
                    raise ForbiddenError("You do not have access to this custom design.")
            elif (
                design.user_id is not None
                or guest_token is None
                or design.session_token != guest_token
            ):
                raise ForbiddenError("You do not have access to this custom design.")

        cart = await self._resolve_cart(
            user_id=user_id, guest_token=guest_token, create_if_missing=True
        )
        assert cart is not None

        existing = await self.repo.find_matching_item(
            cart_id=cart.id,
            item_type=payload.item_type,
            variant_id=payload.variant_id,
            custom_design_id=payload.custom_design_id,
        )
        desired_qty = payload.quantity + (existing.quantity if existing else 0)

        stock_map = await self.products.get_available_stock_map([variant.id])
        available = stock_map.get(variant.id, 0)
        if desired_qty > available:
            raise InsufficientStockError(
                f"Only {available} units available for {variant.color_name} / {variant.size}."
            )

        if existing is not None:
            existing.quantity = desired_qty
        else:
            self.session.add(
                CartItem(
                    cart_id=cart.id,
                    item_type=payload.item_type,
                    variant_id=payload.variant_id,
                    custom_design_id=payload.custom_design_id,
                    quantity=payload.quantity,
                )
            )

        await self.session.commit()
        refreshed = await self._reload_cart(user_id=user_id, guest_token=cart.guest_token)
        return await self._hydrate_cart(refreshed)

    async def update_item(
        self,
        item_id: UUID,
        payload: CartUpdateItemRequest,
        *,
        user_id: UUID | None,
        guest_token: str | None,
    ) -> CartResponse:
        cart = await self._resolve_cart(
            user_id=user_id, guest_token=guest_token, create_if_missing=False
        )
        if cart is None:
            raise NotFoundError("Cart not found.")

        item = await self.repo.get_item_by_id(cart.id, item_id)
        if item is None:
            raise NotFoundError("Cart item not found.")

        if payload.quantity == 0:
            await self.session.delete(item)
        else:
            stock_map = await self.products.get_available_stock_map([item.variant_id])
            available = stock_map.get(item.variant_id, 0)
            if payload.quantity > available:
                raise InsufficientStockError(
                    f"Only {available} units available for this variant."
                )
            item.quantity = payload.quantity

        await self.session.commit()
        refreshed = await self._reload_cart(user_id=user_id, guest_token=cart.guest_token)
        return await self._hydrate_cart(refreshed)

    async def remove_item(
        self,
        item_id: UUID,
        *,
        user_id: UUID | None,
        guest_token: str | None,
    ) -> CartResponse:
        return await self.update_item(
            item_id,
            CartUpdateItemRequest(quantity=0),
            user_id=user_id,
            guest_token=guest_token,
        )

    async def merge_guest_cart(
        self, *, user_id: UUID, guest_token: str | None
    ) -> CartResponse:
        if not guest_token:
            return await self.get_cart(user_id=user_id, guest_token=None)

        guest_cart = await self.repo.get_by_guest_token(guest_token)
        user_cart = await self._resolve_cart(
            user_id=user_id, guest_token=None, create_if_missing=True
        )
        assert user_cart is not None

        if guest_cart is None:
            return await self._hydrate_cart(user_cart)

        variant_ids = [item.variant_id for item in guest_cart.items]
        stock_map = await self.products.get_available_stock_map(variant_ids)

        for g_item in guest_cart.items:
            avail = stock_map.get(g_item.variant_id, 0)
            if avail <= 0:
                continue
            existing = await self.repo.find_matching_item(
                cart_id=user_cart.id,
                item_type=g_item.item_type,
                variant_id=g_item.variant_id,
                custom_design_id=g_item.custom_design_id,
            )
            if existing is not None:
                existing.quantity = min(avail, existing.quantity + g_item.quantity)
            else:
                self.session.add(
                    CartItem(
                        cart_id=user_cart.id,
                        item_type=g_item.item_type,
                        variant_id=g_item.variant_id,
                        custom_design_id=g_item.custom_design_id,
                        quantity=min(avail, g_item.quantity),
                    )
                )

        await self.session.execute(
            update(CustomDesign)
            .where(
                CustomDesign.session_token == guest_token,
                CustomDesign.user_id.is_(None),
            )
            .values(user_id=user_id, session_token=None)
        )

        await self.session.delete(guest_cart)
        await self.session.commit()
        refreshed = await self.repo.get_by_user_id(user_id)
        assert refreshed is not None
        return await self._hydrate_cart(refreshed)

    async def preview_discount(
        self,
        code: str,
        *,
        user_id: UUID | None,
        guest_token: str | None,
    ) -> CartDiscountPreviewResponse:
        cart_dto = await self.get_cart(user_id=user_id, guest_token=guest_token)
        if not cart_dto.items:
            raise SquareError("Add items to your bag before applying a promo code.")

        discount = await self.repo.get_active_discount_by_code(code)
        if discount is None:
            raise NotFoundError("Promo code is invalid or inactive.")

        now = datetime.now(UTC)
        starts_at = (
            discount.starts_at.replace(tzinfo=UTC)
            if discount.starts_at and discount.starts_at.tzinfo is None
            else discount.starts_at
        )
        ends_at = (
            discount.ends_at.replace(tzinfo=UTC)
            if discount.ends_at and discount.ends_at.tzinfo is None
            else discount.ends_at
        )
        if starts_at and now < starts_at:
            raise SquareError("This promo code is not active yet.")
        if ends_at and now > ends_at:
            raise SquareError("This promo code has expired.")
        if discount.usage_limit is not None and discount.used_count >= discount.usage_limit:
            raise SquareError("This promo code has reached its redemption limit.")
        if cart_dto.subtotal_paise < discount.min_order_paise:
            raise SquareError(
                f"Minimum order of ₹{discount.min_order_paise // 100} required for this code."
            )

        if discount.discount_type == "percentage":
            raw_discount = (cart_dto.subtotal_paise * discount.value) // 100
            if discount.max_discount_paise is not None:
                raw_discount = min(raw_discount, discount.max_discount_paise)
        else:
            raw_discount = discount.value

        applied = min(cart_dto.subtotal_paise, max(0, raw_discount))
        return CartDiscountPreviewResponse(
            code=discount.code.upper(),
            discount_type=discount.discount_type,
            discount_paise=applied,
            subtotal_paise=cart_dto.subtotal_paise,
            estimated_total_paise=cart_dto.subtotal_paise - applied,
        )

    async def _reload_cart(
        self, *, user_id: UUID | None, guest_token: str | None
    ) -> Cart:
        refreshed = (
            await self.repo.get_by_user_id(user_id)
            if user_id
            else await self.repo.get_by_guest_token(guest_token or "")
        )
        assert refreshed is not None
        return refreshed

    async def _hydrate_cart(self, cart: Cart) -> CartResponse:
        if not cart.items:
            return CartResponse(
                id=cart.id,
                guest_token=cart.guest_token,
                items=[],
                item_count=0,
                subtotal_paise=0,
            )

        variant_ids = [item.variant_id for item in cart.items]
        variants_stmt = (
            select(ProductVariant, Product)
            .join(Product, Product.id == ProductVariant.product_id)
            .options(selectinload(Product.images))
            .where(ProductVariant.id.in_(variant_ids))
        )
        rows = (await self.session.execute(variants_stmt)).all()
        variant_map = {var.id: (var, prod) for var, prod in rows}

        design_ids = [
            item.custom_design_id
            for item in cart.items
            if item.custom_design_id is not None
        ]
        design_map: dict[UUID, CustomDesign] = {}
        if design_ids:
            d_stmt = select(CustomDesign).where(CustomDesign.id.in_(design_ids))
            design_map = {
                d.id: d for d in (await self.session.execute(d_stmt)).scalars().all()
            }

        stock_map = await self.products.get_available_stock_map(variant_ids)

        hydrated_items: list[CartItemResponse] = []
        subtotal_paise = 0
        total_count = 0

        for item in cart.items:
            pair = variant_map.get(item.variant_id)
            if pair is None:
                continue
            variant, product = pair

            if item.item_type == "custom_print" and item.custom_design_id in design_map:
                unit_price = design_map[item.custom_design_id].calculated_unit_price_paise
                image_url = design_map[item.custom_design_id].preview_front_url
            else:
                unit_price = (
                    variant.price_override_paise
                    if variant.price_override_paise is not None
                    else product.base_price_paise
                )
                primary = next(
                    (img.url for img in product.images if img.is_primary),
                    product.images[0].url if product.images else None,
                )
                image_url = primary

            line_total = unit_price * item.quantity
            subtotal_paise += line_total
            total_count += item.quantity

            hydrated_items.append(
                CartItemResponse(
                    id=item.id,
                    item_type=item.item_type,
                    variant_id=variant.id,
                    custom_design_id=item.custom_design_id,
                    product_id=product.id,
                    product_slug=product.slug,
                    product_title=product.title,
                    sku=variant.sku,
                    size=variant.size,
                    color_name=variant.color_name,
                    color_hex=variant.color_hex,
                    image_url=image_url,
                    quantity=item.quantity,
                    available_quantity=stock_map.get(variant.id, 0),
                    unit_price_paise=unit_price,
                    line_total_paise=line_total,
                )
            )

        return CartResponse(
            id=cart.id,
            guest_token=cart.guest_token,
            items=hydrated_items,
            item_count=total_count,
            subtotal_paise=subtotal_paise,
        )
