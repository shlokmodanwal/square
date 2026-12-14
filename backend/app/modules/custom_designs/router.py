from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status

from app.core.dependencies import (
    CurrentUser,
    DbSession,
    OptionalUser,
    UserRole,
    get_guest_token,
    require_roles,
)
from app.core.exceptions import UnauthorizedError
from app.core.logging import request_id_ctx
from app.core.rate_limit import rate_limit
from app.modules.custom_designs.schemas import (
    CustomBlankProductResponse,
    CustomDesignCreateRequest,
    CustomDesignQuoteRequest,
    CustomDesignQuoteResponse,
    CustomDesignResponse,
    CustomDesignReviewRequest,
    CustomDesignUpdateRequest,
    UploadSignatureRequest,
    UploadSignatureResponse,
)
from app.modules.custom_designs.service import CustomDesignsService
from app.modules.users.models import User
from app.schemas.common import APIResponse, PaginationMeta, ResponseMeta
from app.services.cloudinary import CloudinaryService

router = APIRouter(prefix="/custom-designs", tags=["Custom Designs"])


@router.get("/blanks", response_model=APIResponse[list[CustomBlankProductResponse]])
async def list_customizable_blanks(
    db: DbSession,
) -> APIResponse[list[CustomBlankProductResponse]]:
    blanks = await CustomDesignsService(db).list_blanks()
    return APIResponse(
        data=blanks,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/upload-signature",
    response_model=APIResponse[UploadSignatureResponse],
    dependencies=[
        Depends(rate_limit(scope="custom_upload_sig", max_requests=20, window_seconds=60))
    ],
)
async def create_upload_signature(
    payload: UploadSignatureRequest,
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
) -> APIResponse[UploadSignatureResponse]:
    if current_user is None and guest_token is None:
        raise UnauthorizedError("Sign in or provide a valid guest session to upload artwork.")
    sig = CloudinaryService().generate_upload_signature(subfolder=payload.subfolder)
    return APIResponse(
        data=UploadSignatureResponse(**sig),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post("/quote", response_model=APIResponse[CustomDesignQuoteResponse])
async def calculate_custom_design_quote(
    payload: CustomDesignQuoteRequest,
    db: DbSession,
) -> APIResponse[CustomDesignQuoteResponse]:
    quote = await CustomDesignsService(db).quote_design(payload)
    return APIResponse(
        data=quote,
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("", response_model=APIResponse[list[CustomDesignResponse]])
async def list_my_custom_designs(
    current_user: CurrentUser,
    db: DbSession,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
) -> APIResponse[list[CustomDesignResponse]]:
    items, total, safe_page, safe_size = await CustomDesignsService(
        db
    ).list_my_designs(current_user, page=page, page_size=page_size)
    return APIResponse(
        data=[CustomDesignResponse.model_validate(item) for item in items],
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=safe_page, page_size=safe_size, total_items=total
            ),
        ),
    )


@router.post(
    "",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[CustomDesignResponse],
    dependencies=[
        Depends(rate_limit(scope="custom_design_create", max_requests=15, window_seconds=60))
    ],
)
async def create_custom_design(
    payload: CustomDesignCreateRequest,
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
) -> APIResponse[CustomDesignResponse]:
    design = await CustomDesignsService(db).create_design(
        payload, user=current_user, guest_token=guest_token
    )
    return APIResponse(
        data=CustomDesignResponse.model_validate(design),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/{design_id}", response_model=APIResponse[CustomDesignResponse])
async def get_custom_design(
    design_id: UUID,
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
) -> APIResponse[CustomDesignResponse]:
    design = await CustomDesignsService(db).get_design(
        design_id, user=current_user, guest_token=guest_token
    )
    return APIResponse(
        data=CustomDesignResponse.model_validate(design),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch("/{design_id}", response_model=APIResponse[CustomDesignResponse])
async def update_custom_design(
    design_id: UUID,
    payload: CustomDesignUpdateRequest,
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
) -> APIResponse[CustomDesignResponse]:
    design = await CustomDesignsService(db).update_design(
        design_id, payload, user=current_user, guest_token=guest_token
    )
    return APIResponse(
        data=CustomDesignResponse.model_validate(design),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post("/{design_id}/submit", response_model=APIResponse[CustomDesignResponse])
async def submit_custom_design_for_review(
    design_id: UUID,
    current_user: OptionalUser,
    guest_token: Annotated[str | None, Depends(get_guest_token)],
    db: DbSession,
) -> APIResponse[CustomDesignResponse]:
    design = await CustomDesignsService(db).submit_for_review(
        design_id, user=current_user, guest_token=guest_token
    )
    return APIResponse(
        data=CustomDesignResponse.model_validate(design),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post("/{design_id}/review", response_model=APIResponse[CustomDesignResponse])
async def review_custom_design(
    design_id: UUID,
    payload: CustomDesignReviewRequest,
    db: DbSession,
    reviewer: Annotated[
        User,
        Depends(
            require_roles(
                UserRole.DESIGNER_REVIEWER, UserRole.ADMIN, UserRole.SUPER_ADMIN
            )
        ),
    ],
) -> APIResponse[CustomDesignResponse]:
    design = await CustomDesignsService(db).review_design(
        design_id, payload, reviewer=reviewer
    )
    return APIResponse(
        data=CustomDesignResponse.model_validate(design),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
