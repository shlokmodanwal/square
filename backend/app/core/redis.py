from typing import cast

from redis.asyncio import Redis

from app.core.config import get_settings

_redis_client: Redis | None = None


async def init_redis() -> Redis:
    """Initialize the global async Redis client pool."""
    global _redis_client
    if _redis_client is None:
        settings = get_settings()
        _redis_client = Redis.from_url(
            settings.REDIS_URL,
            encoding="utf-8",
            decode_responses=True,
        )
    return _redis_client


async def close_redis() -> None:
    """Gracefully close the global Redis client pool."""
    global _redis_client
    if _redis_client is not None:
        await _redis_client.aclose()
        _redis_client = None


def get_redis() -> Redis:
    """Return the active Redis client instance."""
    if _redis_client is None:
        settings = get_settings()
        return cast(
            Redis,
            Redis.from_url(
                settings.REDIS_URL,
                encoding="utf-8",
                decode_responses=True,
            ),
        )
    return _redis_client


async def check_redis_health() -> bool:
    """Verify Redis connectivity with a PING probe."""
    try:
        client = get_redis()
        return bool(await client.ping())
    except Exception:
        return False
