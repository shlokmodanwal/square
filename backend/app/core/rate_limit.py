import secrets
import time
from collections.abc import Callable, Coroutine
from typing import Any

from fastapi import Request

from app.core.config import get_settings
from app.core.exceptions import RateLimitError
from app.core.logging import get_logger
from app.core.redis import get_redis

logger = get_logger(__name__)


def rate_limit(
    *,
    scope: str,
    max_requests: int,
    window_seconds: int,
) -> Callable[[Request], Coroutine[Any, Any, None]]:
    """Return a FastAPI dependency enforcing a Redis sliding-window rate limit."""

    async def _limiter(request: Request) -> None:
        settings = get_settings()
        if not settings.RATE_LIMIT_ENABLED:
            return

        client_ip = request.client.host if request.client else "unknown"
        key = f"rl:{scope}:{client_ip}"
        now_ms = int(time.time() * 1000)
        window_start = now_ms - (window_seconds * 1000)

        try:
            redis = get_redis()
            pipe = redis.pipeline()
            pipe.zremrangebyscore(key, 0, window_start)
            member = f"{now_ms}:{secrets.token_hex(4)}"
            pipe.zadd(key, {member: now_ms})
            pipe.zcard(key)
            pipe.expire(key, window_seconds)
            results = await pipe.execute()
            request_count = int(results[2])
        except Exception as exc:
            logger.warning("rate_limit_redis_unavailable", scope=scope, error=str(exc))
            if settings.RATE_LIMIT_FAIL_CLOSED:
                raise RateLimitError(
                    "Rate limiter unavailable. Please retry shortly."
                ) from exc
            return

        if request_count > max_requests:
            raise RateLimitError(
                f"Too many requests for {scope}. Please try again shortly."
            )

    return _limiter
