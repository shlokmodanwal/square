import secrets
from datetime import UTC, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import ForbiddenError, NotFoundError, SquareError
from app.modules.bulk_orders.models import (
    BulkOrderRequest,
    BulkOrderStatusHistory,
)
from app.modules.bulk_orders.repository import BulkOrderRepository
from app.modules.bulk_orders.schemas import (
    BulkEstimateRequest,
    BulkEstimateResponse,
    BulkOrderCreateRequest,
)
from app.modules.custom_designs.models import CustomDesign
from app.modules.products.repository import ProductRepository
from app.modules.users.models import User
from app.utils.pagination import clamp_pagination


def _tier_discount_percent(quantity: int) -> int:
    if quantity >= 250:
        return 35
    if quantity >= 100:
        return 28
    if quantity >= 50:
        return 20
    return 12


class BulkOrdersService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = BulkOrderRepository(session)
        self.products = ProductRepository(session)

    async def estimate(self, payload: BulkEstimateRequest) -> BulkEstimateResponse:
        product = await self.products.get_by_id(payload.blank_product_id)
        if product is None or not product.is_customizable_blank:
            raise NotFoundError("Selected blank garment is unavailable for bulk orders.")

        print_addon = 20000 + max(0, payload.print_sides - 1) * 12000
        retail_unit = product.base_price_paise + print_addon
        discount_pct = _tier_discount_percent(payload.total_quantity)
        unit_price = (retail_unit * (100 - discount_pct)) // 100

        return BulkEstimateResponse(
            total_quantity=payload.total_quantity,
            discount_percent=discount_pct,
            estimated_unit_price_paise=unit_price,
            estimated_total_paise=unit_price * payload.total_quantity,
        )

    async def create_request(
        self,
        payload: BulkOrderCreateRequest,
        *,
        user: User | None,
        guest_token: str | None = None,
    ) -> BulkOrderRequest:
        product = await self.products.get_by_id(payload.blank_product_id)
        if product is None or not product.is_customizable_blank:
            raise NotFoundError("Selected blank garment is unavailable for bulk orders.")

        if payload.custom_design_id is not None:
            design = await self.session.get(CustomDesign, payload.custom_design_id)
            if design is None:
                raise NotFoundError("Attached custom design not found.")
            if user is not None:
                is_owner = design.user_id == user.id or (
                    design.user_id is None
                    and guest_token is not None
                    and design.session_token == guest_token
                )
                if not is_owner:
                    raise ForbiddenError("You do not have access to the attached design.")
            elif (
                design.user_id is not None
                or guest_token is None
                or design.session_token != guest_token
            ):
                raise ForbiddenError("You do not have access to the attached design.")

        req_number = f"SQ-BLK-{datetime.now(UTC).year}-{secrets.token_hex(3).upper()}"
        bulk_req = BulkOrderRequest(
            request_number=req_number,
            user_id=user.id if user else None,
            organization_name=payload.organization_name.strip(),
            contact_name=payload.contact_name.strip(),
            contact_email=str(payload.contact_email).lower(),
            contact_phone=payload.contact_phone.strip(),
            blank_product_id=product.id,
            custom_design_id=payload.custom_design_id,
            size_breakdown_json=payload.size_breakdown,
            total_quantity=payload.total_quantity,
            target_delivery_date=payload.target_delivery_date,
            notes=payload.notes,
            status="submitted",
        )
        self.session.add(bulk_req)
        await self.session.flush()

        self.session.add(
            BulkOrderStatusHistory(
                bulk_order_id=bulk_req.id,
                from_status=None,
                to_status="submitted",
                note="Bulk order inquiry submitted.",
                changed_by=user.id if user else None,
            )
        )
        await self.session.commit()
        created = await self.repo.get_by_request_number(req_number)
        assert created is not None
        return created

    async def list_my_requests(
        self, user: User, *, page: int = 1, page_size: int = 20
    ) -> tuple[list[BulkOrderRequest], int, int, int]:
        bounds = clamp_pagination(page, page_size)
        items, total = await self.repo.list_for_user(
            user.id, offset=bounds.offset, limit=bounds.page_size
        )
        return items, total, bounds.page, bounds.page_size

    async def get_request(
        self, request_number: str, *, user: User
    ) -> BulkOrderRequest:
        req = await self.repo.get_by_request_number(request_number)
        if req is None:
            raise NotFoundError("Bulk order request not found.")
        if req.user_id != user.id and user.role not in ("admin", "super_admin"):
            raise ForbiddenError("You do not have access to this bulk request.")
        return req

    async def accept_quote(
        self, request_number: str, quote_id: str, *, user: User
    ) -> BulkOrderRequest:
        from uuid import UUID

        req = await self.get_request(request_number, user=user)
        quote = await self.repo.get_quote(req.id, UUID(quote_id))
        if quote is None:
            raise NotFoundError("Quote not found.")
        if quote.status != "sent":
            raise SquareError(f"Quote in '{quote.status}' status cannot be accepted.")

        now = datetime.now(UTC)
        valid_until = (
            quote.valid_until.replace(tzinfo=UTC)
            if quote.valid_until.tzinfo is None
            else quote.valid_until
        )
        if valid_until < now:
            quote.status = "expired"
            await self.session.commit()
            raise SquareError("This quote has expired.")

        quote.status = "accepted"
        prev = req.status
        req.status = "quote_accepted"
        self.session.add(
            BulkOrderStatusHistory(
                bulk_order_id=req.id,
                from_status=prev,
                to_status="quote_accepted",
                note=f"Quote v{quote.version} accepted by customer.",
                changed_by=user.id,
            )
        )
        await self.session.commit()
        refreshed = await self.repo.get_by_request_number(req.request_number)
        assert refreshed is not None
        return refreshed
