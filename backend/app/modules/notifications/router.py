from uuid import UUID

from fastapi import APIRouter, Query

from app.core.dependencies import CurrentUser, DbSession
from app.core.logging import request_id_ctx
from app.modules.notifications.schemas import NotificationResponse
from app.modules.notifications.service import NotificationsService
from app.schemas.common import (
    APIResponse,
    MessageResponse,
    PaginationMeta,
    ResponseMeta,
)

router = APIRouter(prefix="/notifications", tags=["Notifications"])


@router.get("", response_model=APIResponse[list[NotificationResponse]])
async def list_notifications(
    current_user: CurrentUser,
    db: DbSession,
    unread_only: bool = False,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=50),
) -> APIResponse[list[NotificationResponse]]:
    items, total, safe_page, safe_size = await NotificationsService(db).list_for_user(
        current_user.id, unread_only=unread_only, page=page, page_size=page_size
    )
    return APIResponse(
        data=[NotificationResponse.model_validate(item) for item in items],
        meta=ResponseMeta(
            request_id=request_id_ctx.get(),
            pagination=PaginationMeta.build(
                page=safe_page, page_size=safe_size, total_items=total
            ),
        ),
    )


@router.patch(
    "/{notification_id}/read",
    response_model=APIResponse[NotificationResponse],
)
async def mark_notification_read(
    notification_id: UUID,
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[NotificationResponse]:
    notif = await NotificationsService(db).mark_read(current_user.id, notification_id)
    return APIResponse(
        data=NotificationResponse.model_validate(notif),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post("/read-all", response_model=APIResponse[MessageResponse])
async def mark_all_notifications_read(
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    await NotificationsService(db).mark_all_read(current_user.id)
    return APIResponse(
        data=MessageResponse(message="All notifications marked as read."),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
