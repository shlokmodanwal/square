from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Header, Request

from app.core.dependencies import CurrentUser, DbSession, UserRole, require_roles
from app.core.logging import request_id_ctx
from app.core.rate_limit import rate_limit
from app.modules.payments.schemas import (
    PaymentResponse,
    PaymentVerifyResponse,
    RazorpayVerifyRequest,
    RefundCreateRequest,
    RefundResponse,
)
from app.modules.payments.service import PaymentsService
from app.modules.users.models import User
from app.schemas.common import APIResponse, ResponseMeta

router = APIRouter(prefix="/payments", tags=["Payments"])


@router.post(
    "/razorpay/verify",
    response_model=APIResponse[PaymentVerifyResponse],
    dependencies=[Depends(rate_limit(scope="payments_verify", max_requests=15, window_seconds=60))],
)
async def verify_razorpay_payment(
    payload: RazorpayVerifyRequest,
    db: DbSession,
) -> APIResponse[PaymentVerifyResponse]:
    result = await PaymentsService(db).verify_client_payment(payload)
    return APIResponse(
        data=result,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post("/razorpay/webhook")
async def handle_razorpay_webhook(
    request: Request,
    db: DbSession,
    x_razorpay_signature: Annotated[str | None, Header(alias="X-Razorpay-Signature")] = None,
    x_razorpay_event_id: Annotated[str | None, Header(alias="X-Razorpay-Event-Id")] = None,
) -> dict[str, object]:
    raw_body = await request.body()
    result = await PaymentsService(db).process_webhook(
        raw_body=raw_body,
        signature_header=x_razorpay_signature,
        event_id_header=x_razorpay_event_id,
    )
    return {"success": True, "data": result}


@router.get("/{order_number}", response_model=APIResponse[PaymentResponse])
async def get_order_payment(
    order_number: str,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[PaymentResponse]:
    payment = await PaymentsService(db).get_payment_for_order(
        order_number, current_user
    )
    return APIResponse(
        data=PaymentResponse.model_validate(payment),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post("/{payment_id}/refund", response_model=APIResponse[RefundResponse])
async def issue_payment_refund(
    payment_id: UUID,
    payload: RefundCreateRequest,
    db: DbSession,
    admin_user: Annotated[User, Depends(require_roles(UserRole.ADMIN, UserRole.SUPER_ADMIN))],
) -> APIResponse[RefundResponse]:
    refund = await PaymentsService(db).issue_refund(
        payment_id, payload, admin_user=admin_user
    )
    return APIResponse(
        data=RefundResponse.model_validate(refund),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
