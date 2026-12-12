from typing import Any
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.core.exceptions import NotFoundError
from app.modules.notifications.models import Notification
from app.modules.notifications.repository import NotificationRepository
from app.utils.pagination import clamp_pagination


class NotificationsService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.repo = NotificationRepository(session)

    async def list_for_user(
        self,
        user_id: UUID,
        *,
        unread_only: bool = False,
        page: int = 1,
        page_size: int = 20,
    ) -> tuple[list[Notification], int, int, int]:
        bounds = clamp_pagination(page, page_size)
        items, total = await self.repo.list_for_user(
            user_id,
            unread_only=unread_only,
            offset=bounds.offset,
            limit=bounds.page_size,
        )
        return items, total, bounds.page, bounds.page_size

    async def mark_read(self, user_id: UUID, notification_id: UUID) -> Notification:
        notif = await self.repo.get_owned(user_id, notification_id)
        if notif is None:
            raise NotFoundError("Notification not found.")
        notif.is_read = True
        await self.session.commit()
        await self.session.refresh(notif)
        return notif

    async def mark_all_read(self, user_id: UUID) -> None:
        await self.repo.mark_all_read(user_id)
        await self.session.commit()

    async def record_notification(
        self,
        *,
        user_id: UUID,
        event_type: str,
        title: str,
        body: str,
        channel: str = "in_app",
        metadata_json: dict[str, Any] | None = None,
    ) -> Notification:
        """Persist a notification inside the caller's transaction."""
        notif = Notification(
            user_id=user_id,
            channel=channel,
            event_type=event_type,
            title=title,
            body=body,
            metadata_json=metadata_json,
        )
        return await self.repo.create(notif)
