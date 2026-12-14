import asyncio
import hashlib
import secrets
import time
from collections import OrderedDict
from datetime import UTC, datetime, timedelta
from typing import Any
from uuid import UUID

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError

from app.core.config import get_settings
from app.core.logging import get_logger
from app.core.redis import get_redis

logger = get_logger(__name__)

_password_hasher = PasswordHasher(
    time_cost=3,
    memory_cost=65536,
    parallelism=4,
)

# Precomputed valid Argon2id hash used to equalize login timing on unknown emails.
_DUMMY_PASSWORD_HASH = _password_hasher.hash("square-timing-pad-not-a-password")

# Bounded fallback cache for consumed purpose JTIs when Redis is unavailable.
_LOCAL_CONSUMED_JTIS: OrderedDict[str, float] = OrderedDict()
_LOCAL_JTI_LOCK = asyncio.Lock()
_MAX_LOCAL_JTIS = 4096


def hash_password(plain_password: str) -> str:
    """Hash a plaintext password using Argon2id."""
    return _password_hasher.hash(plain_password)


def verify_password(plain_password: str, password_hash: str) -> bool:
    """Verify a plaintext password against a stored Argon2id hash."""
    try:
        return _password_hasher.verify(password_hash, plain_password)
    except VerifyMismatchError:
        return False


def verify_password_constant_time(
    plain_password: str, password_hash: str | None
) -> bool:
    """Verify password while running Argon2id even when no user record exists."""
    target = password_hash if password_hash else _DUMMY_PASSWORD_HASH
    matched = verify_password(plain_password, target)
    return bool(password_hash) and matched


def create_access_token(
    subject: str | UUID,
    role: str,
    *,
    extra_claims: dict[str, Any] | None = None,
) -> str:
    """Sign a short-lived JWT access token."""
    settings = get_settings()
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": str(subject),
        "role": role,
        "type": "access",
        "jti": secrets.token_hex(8),
        "iat": int(now.timestamp()),
        "exp": int(
            (now + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)).timestamp()
        ),
    }
    if extra_claims:
        payload.update(extra_claims)
    return jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )


def decode_access_token(token: str) -> dict[str, Any]:
    """Decode and validate a JWT access token."""
    settings = get_settings()
    return jwt.decode(
        token,
        settings.JWT_SECRET_KEY,
        algorithms=[settings.JWT_ALGORITHM],
    )


def generate_refresh_token() -> tuple[str, str]:
    """Return (raw_opaque_token, sha256_hex_digest)."""
    raw = secrets.token_urlsafe(48)
    return raw, hash_token(raw)


def hash_token(raw_token: str) -> str:
    """Hash an opaque token with SHA-256 before database storage."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def create_purpose_token(
    subject: str | UUID,
    purpose: str,
    *,
    expires_minutes: int = 30,
) -> str:
    """Create a short-lived single-use signed JWT for email verification or password reset."""
    settings = get_settings()
    now = datetime.now(UTC)
    payload: dict[str, Any] = {
        "sub": str(subject),
        "purpose": purpose,
        "type": "purpose",
        "jti": secrets.token_hex(16),
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(minutes=expires_minutes)).timestamp()),
    }
    return jwt.encode(
        payload,
        settings.JWT_SECRET_KEY,
        algorithm=settings.JWT_ALGORITHM,
    )


def decode_purpose_token(token: str, expected_purpose: str) -> UUID:
    """Decode and validate a single-purpose token, returning the user UUID."""
    payload = decode_access_token(token)
    if payload.get("type") != "purpose" or payload.get("purpose") != expected_purpose:
        raise jwt.InvalidTokenError("Token purpose mismatch")
    return UUID(str(payload["sub"]))


async def consume_purpose_token(token: str, expected_purpose: str) -> UUID:
    """Decode a purpose token and atomically burn its JTI so it cannot be replayed."""
    payload = decode_access_token(token)
    if payload.get("type") != "purpose" or payload.get("purpose") != expected_purpose:
        raise jwt.InvalidTokenError("Token purpose mismatch")

    jti = payload.get("jti")
    exp = int(payload.get("exp", 0))
    now_ts = int(time.time())
    ttl = max(60, exp - now_ts)

    if not isinstance(jti, str) or len(jti) < 16:
        raise jwt.InvalidTokenError("Token missing nonce identifier")

    key = f"purpose_used:{expected_purpose}:{jti}"
    try:
        redis = get_redis()
        acquired = await redis.set(key, "1", ex=ttl, nx=True)
        if not acquired:
            raise jwt.InvalidTokenError("Purpose token already consumed")
    except jwt.InvalidTokenError:
        raise
    except Exception as exc:
        logger.warning("purpose_token_redis_fallback", purpose=expected_purpose, error=str(exc))
        async with _LOCAL_JTI_LOCK:
            now_f = time.time()
            expired = [k for k, v in _LOCAL_CONSUMED_JTIS.items() if v < now_f]
            for k in expired:
                _LOCAL_CONSUMED_JTIS.pop(k, None)
            if key in _LOCAL_CONSUMED_JTIS:
                raise jwt.InvalidTokenError("Purpose token already consumed") from exc
            _LOCAL_CONSUMED_JTIS[key] = float(now_ts + ttl)
            while len(_LOCAL_CONSUMED_JTIS) > _MAX_LOCAL_JTIS:
                _LOCAL_CONSUMED_JTIS.popitem(last=False)

    return UUID(str(payload["sub"]))
