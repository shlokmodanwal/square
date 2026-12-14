import re
from collections.abc import Callable, Coroutine
from enum import StrEnum
from typing import Annotated, Any
from uuid import UUID

import jwt
from fastapi import Depends, Header
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from redis.asyncio import Redis
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db_session
from app.core.exceptions import ForbiddenError, UnauthorizedError
from app.core.redis import get_redis
from app.core.security import decode_access_token
from app.modules.users.models import User


class UserRole(StrEnum):
    CUSTOMER = "customer"
    DESIGNER_REVIEWER = "designer_reviewer"
    ADMIN = "admin"
    SUPER_ADMIN = "super_admin"


_bearer_scheme = HTTPBearer(auto_error=False)

DbSession = Annotated[AsyncSession, Depends(get_db_session)]
RedisDep = Annotated[Redis, Depends(get_redis)]


async def get_current_user_optional(
    db: DbSession,
    credentials: Annotated[HTTPAuthorizationCredentials | None, Depends(_bearer_scheme)],
) -> User | None:
    """Decode Bearer JWT if supplied; return None for anonymous requests."""
    if credentials is None:
        return None

    try:
        payload = decode_access_token(credentials.credentials)
        if payload.get("type") != "access":
            raise UnauthorizedError("Invalid token type.")
        user_id = UUID(str(payload["sub"]))
    except (jwt.PyJWTError, ValueError, KeyError) as exc:
        raise UnauthorizedError("Invalid or expired access token.") from exc

    user = await db.get(User, user_id)
    if user is None or not user.is_active:
        raise UnauthorizedError("Account is inactive or no longer exists.")
    return user


async def get_current_user(
    user: Annotated[User | None, Depends(get_current_user_optional)],
) -> User:
    """Require an authenticated active user."""
    if user is None:
        raise UnauthorizedError("Authentication credentials were not provided.")
    return user


CurrentUser = Annotated[User, Depends(get_current_user)]
OptionalUser = Annotated[User | None, Depends(get_current_user_optional)]


def require_roles(
    *allowed_roles: UserRole,
) -> Callable[[CurrentUser], Coroutine[Any, Any, User]]:
    """Enforce role-based access control on protected endpoints."""
    allowed = {role.value for role in allowed_roles}

    async def _guard(current_user: CurrentUser) -> User:
        if current_user.role not in allowed:
            raise ForbiddenError("You do not have permission to perform this action.")
        return current_user

    return _guard


_GUEST_TOKEN_RE = re.compile(r"^[A-Za-z0-9_-]{16,64}$")


def get_guest_token(
    x_guest_token: Annotated[str | None, Header(alias="X-Guest-Token")] = None,
) -> str | None:
    """Extract optional high-entropy guest session token for anonymous flows."""
    if not x_guest_token:
        return None
    cleaned = x_guest_token.strip()
    if not _GUEST_TOKEN_RE.match(cleaned):
        return None
    return cleaned
