from uuid import UUID

from fastapi import APIRouter, Depends, status

from app.core.dependencies import DbSession, UserRole, require_roles
from app.core.logging import request_id_ctx
from app.modules.college_edition.schemas import (
    CollegeCreateRequest,
    CollegeDropCreateRequest,
    CollegeDropResponse,
    CollegeDropUpdateRequest,
    CollegeResponse,
    CollegeWithDropsResponse,
)
from app.modules.college_edition.service import CollegeEditionService
from app.schemas.common import APIResponse, ResponseMeta

router = APIRouter(prefix="/college-edition", tags=["College Edition"])
_admin_only = Depends(require_roles(UserRole.ADMIN, UserRole.SUPER_ADMIN))


@router.get("/colleges", response_model=APIResponse[list[CollegeResponse]])
async def list_colleges(
    db: DbSession,
    q: str | None = None,
    city: str | None = None,
    state: str | None = None,
) -> APIResponse[list[CollegeResponse]]:
    items = await CollegeEditionService(db).list_colleges(q=q, city=city, state=state)
    return APIResponse(
        data=[CollegeResponse.model_validate(item) for item in items],
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/colleges/{slug}", response_model=APIResponse[CollegeWithDropsResponse])
async def get_college(
    slug: str, db: DbSession
) -> APIResponse[CollegeWithDropsResponse]:
    college = await CollegeEditionService(db).get_college_by_slug(slug)
    return APIResponse(
        data=CollegeWithDropsResponse.model_validate(college),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/colleges",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[CollegeResponse],
    dependencies=[_admin_only],
)
async def create_college(
    payload: CollegeCreateRequest,
    db: DbSession,
) -> APIResponse[CollegeResponse]:
    college = await CollegeEditionService(db).create_college(payload)
    return APIResponse(
        data=CollegeResponse.model_validate(college),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/drops", response_model=APIResponse[list[CollegeDropResponse]])
async def list_drops(db: DbSession) -> APIResponse[list[CollegeDropResponse]]:
    drops = await CollegeEditionService(db).list_active_drops()
    return APIResponse(
        data=[CollegeDropResponse.model_validate(d) for d in drops],
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/drops/{slug}", response_model=APIResponse[CollegeDropResponse])
async def get_drop(slug: str, db: DbSession) -> APIResponse[CollegeDropResponse]:
    drop = await CollegeEditionService(db).get_drop_by_slug(slug)
    return APIResponse(
        data=CollegeDropResponse.model_validate(drop),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/drops",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[CollegeDropResponse],
    dependencies=[_admin_only],
)
async def create_drop(
    payload: CollegeDropCreateRequest,
    db: DbSession,
) -> APIResponse[CollegeDropResponse]:
    drop = await CollegeEditionService(db).create_drop(payload)
    return APIResponse(
        data=CollegeDropResponse.model_validate(drop),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.patch(
    "/drops/{drop_id}",
    response_model=APIResponse[CollegeDropResponse],
    dependencies=[_admin_only],
)
async def update_drop(
    drop_id: UUID,
    payload: CollegeDropUpdateRequest,
    db: DbSession,
) -> APIResponse[CollegeDropResponse]:
    drop = await CollegeEditionService(db).update_drop(drop_id, payload)
    return APIResponse(
        data=CollegeDropResponse.model_validate(drop),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
