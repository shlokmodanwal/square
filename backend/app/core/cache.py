import json
from typing import Any

from app.core.logging import get_logger
from app.core.redis import get_redis

logger = get_logger(__name__)


async def cache_get_json(key: str) -> Any | None:
    """Read a JSON-serialized value from Redis; fail-open if Redis is unavailable."""
    try:
        raw = await get_redis().get(key)
        return json.loads(raw) if raw is not None else None
    except Exception as exc:
        logger.debug("redis_cache_get_skipped", key=key, error=str(exc))
        return None


async def cache_set_json(key: str, value: Any, ttl_seconds: int = 120) -> None:
    """Write a JSON-serialized value to Redis with TTL; fail-open on error."""
    try:
        await get_redis().set(key, json.dumps(value, default=str), ex=ttl_seconds)
    except Exception as exc:
        logger.debug("redis_cache_set_skipped", key=key, error=str(exc))


async def cache_delete_prefix(prefix: str) -> None:
    """Invalidate cached keys matching a prefix using SCAN."""
    try:
        redis = get_redis()
        keys = [k async for k in redis.scan_iter(match=f"{prefix}*")]
        if keys:
            await redis.delete(*keys)
    except Exception as exc:
        logger.debug("redis_cache_invalidate_skipped", prefix=prefix, error=str(exc))
