from datetime import datetime
from typing import Any
from uuid import UUID

from app.schemas.common import BaseSchema


class NotificationResponse(BaseSchema):
    id: UUID
    channel: str
    event_type: str
    title: str
    body: str
    metadata_json: dict[str, Any] | None = None
    is_read: bool
    sent_at: datetime | None = None
    created_at: datetime
