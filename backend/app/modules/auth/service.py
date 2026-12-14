import uuid
from datetime import UTC, datetime, timedelta

import jwt
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.exceptions import ConflictError, SquareError, UnauthorizedError
from app.core.logging import get_logger
from app.core.security import (
    consume_purpose_token,
    create_access_token,
    create_purpose_token,
    generate_refresh_token,
    hash_password,
    hash_token,
    verify_password_constant_time,
)
from app.modules.auth.models import RefreshToken
from app.modules.auth.repository import RefreshTokenRepository
from app.modules.auth.schemas import LoginRequest, RegisterRequest
from app.modules.users.models import User
from app.modules.users.repository import UserRepository
from app.services.email import EmailService

logger = get_logger(__name__)


class AuthService:
    def __init__(self, session: AsyncSession) -> None:
        self.session = session
        self.users = UserRepository(session)
        self.tokens = RefreshTokenRepository(session)

    async def register(
        self,
        payload: RegisterRequest,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> tuple[User, str, str]:
        normalized_email = payload.email.lower()
        if await self.users.get_by_email(normalized_email) is not None:
            raise ConflictError("An account with this email already exists.")

        if payload.phone and await self.users.get_by_phone(payload.phone) is not None:
            raise ConflictError("An account with this phone number already exists.")

        user = User(
            email=normalized_email,
            phone=payload.phone,
            password_hash=hash_password(payload.password),
            full_name=payload.full_name.strip(),
            role="customer",
        )
        await self.users.create(user)

        access_token, raw_refresh = await self._issue_token_pair(
            user, family_id=uuid.uuid4(), user_agent=user_agent, ip_address=ip_address
        )
        await self.session.commit()
        await self.session.refresh(user)
        return user, access_token, raw_refresh

    async def login(
        self,
        payload: LoginRequest,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> tuple[User, str, str]:
        user = await self.users.get_by_email(payload.email.lower())
        if not verify_password_constant_time(
            payload.password, user.password_hash if user is not None else None
        ) or user is None:
            raise UnauthorizedError("Invalid email or password.")

        if not user.is_active:
            raise UnauthorizedError("This account has been deactivated.")

        user.last_login_at = datetime.now(UTC)
        access_token, raw_refresh = await self._issue_token_pair(
            user, family_id=uuid.uuid4(), user_agent=user_agent, ip_address=ip_address
        )
        await self.session.commit()
        await self.session.refresh(user)
        return user, access_token, raw_refresh

    async def refresh(
        self,
        raw_refresh_token: str | None,
        *,
        user_agent: str | None = None,
        ip_address: str | None = None,
    ) -> tuple[User, str, str]:
        if not raw_refresh_token:
            raise UnauthorizedError("Refresh token missing.")

        digest = hash_token(raw_refresh_token)
        stored = await self.tokens.get_by_hash(digest)
        if stored is None:
            raise UnauthorizedError("Invalid refresh token.")

        now = datetime.now(UTC)
        # Reuse detection: if an already-revoked token is presented, revoke entire family
        if stored.revoked_at is not None:
            await self.tokens.revoke_family(stored.family_id)
            await self.session.commit()
            raise UnauthorizedError("Refresh token reuse detected. Please sign in again.")

        expires_at = (
            stored.expires_at.replace(tzinfo=UTC)
            if stored.expires_at.tzinfo is None
            else stored.expires_at
        )
        if expires_at < now:
            raise UnauthorizedError("Refresh token expired.")

        user = await self.users.get_by_id(stored.user_id)
        if user is None or not user.is_active:
            raise UnauthorizedError("User account is unavailable.")

        stored.revoked_at = now
        access_token, new_refresh = await self._issue_token_pair(
            user,
            family_id=stored.family_id,
            user_agent=user_agent,
            ip_address=ip_address,
        )
        await self.session.commit()
        return user, access_token, new_refresh

    async def logout(self, raw_refresh_token: str | None) -> None:
        if not raw_refresh_token:
            return
        stored = await self.tokens.get_by_hash(hash_token(raw_refresh_token))
        if stored is not None and stored.revoked_at is None:
            stored.revoked_at = datetime.now(UTC)
            await self.session.commit()

    async def request_password_reset(self, email: str) -> str | None:
        """Issue a password reset token if account exists; never leak account existence."""
        user = await self.users.get_by_email(email.lower())
        if user is None or not user.is_active:
            return None

        settings = get_settings()
        token = create_purpose_token(user.id, "password_reset", expires_minutes=30)
        reset_url = f"{settings.FRONTEND_BASE_URL}/reset-password?token={token}"
        try:
            EmailService.send_email(
                to_email=user.email,
                subject="Reset your SQUARE password",
                body_text=(
                    f"Hi {user.full_name},\n\n"
                    f"Use this link within 30 minutes to reset your SQUARE password:\n"
                    f"{reset_url}\n"
                ),
            )
        except Exception as exc:
            logger.warning("password_reset_email_failed", error=str(exc))
        return token

    async def reset_password(self, token: str, new_password: str) -> None:
        try:
            user_id = await consume_purpose_token(token, "password_reset")
        except jwt.PyJWTError as exc:
            raise SquareError(
                "Invalid or expired password reset token.",
                code="INVALID_TOKEN",
            ) from exc

        user = await self.users.get_by_id(user_id)
        if user is None or not user.is_active:
            raise SquareError("Account not found.", code="INVALID_TOKEN")

        user.password_hash = hash_password(new_password)
        await self.tokens.revoke_all_for_user(user.id)
        await self.session.commit()

    async def send_verification_email(self, user: User) -> str:
        settings = get_settings()
        token = create_purpose_token(user.id, "verify_email", expires_minutes=1440)
        verify_url = f"{settings.FRONTEND_BASE_URL}/verify-email?token={token}"
        try:
            EmailService.send_email(
                to_email=user.email,
                subject="Verify your SQUARE email",
                body_text=(
                    f"Hi {user.full_name},\n\n"
                    f"Verify your email address by visiting:\n{verify_url}\n"
                ),
            )
        except Exception as exc:
            logger.warning("verification_email_failed", error=str(exc))
        return token

    async def verify_email(self, token: str) -> User:
        try:
            user_id = await consume_purpose_token(token, "verify_email")
        except jwt.PyJWTError as exc:
            raise SquareError(
                "Invalid or expired email verification token.",
                code="INVALID_TOKEN",
            ) from exc

        user = await self.users.get_by_id(user_id)
        if user is None:
            raise SquareError("Account not found.", code="INVALID_TOKEN")

        user.is_verified = True
        await self.session.commit()
        await self.session.refresh(user)
        return user

    async def _issue_token_pair(
        self,
        user: User,
        *,
        family_id: uuid.UUID,
        user_agent: str | None,
        ip_address: str | None,
    ) -> tuple[str, str]:
        settings = get_settings()
        access_token = create_access_token(user.id, user.role)
        raw_refresh, digest = generate_refresh_token()

        refresh_row = RefreshToken(
            user_id=user.id,
            token_hash=digest,
            family_id=family_id,
            expires_at=datetime.now(UTC)
            + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
            user_agent=user_agent,
            ip_address=ip_address,
        )
        await self.tokens.create(refresh_row)
        return access_token, raw_refresh
