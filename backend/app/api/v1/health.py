from fastapi import APIRouter, status
from fastapi.responses import JSONResponse

from app.core.database import check_database_health
from app.core.logging import request_id_ctx
from app.core.redis import check_redis_health

router = APIRouter(tags=["System"])


@router.get("/health", status_code=status.HTTP_200_OK)
async def liveness_check() -> dict[str, object]:
    """Liveness probe confirming the FastAPI process is responsive."""
    return {
        "success": True,
        "data": {"status": "ok", "service": "square-api"},
        "meta": {"request_id": request_id_ctx.get()},
    }


@router.get("/ready")
async def readiness_check() -> JSONResponse:
    """Readiness probe verifying PostgreSQL and Redis connectivity."""
    db_ok = await check_database_health()
    redis_ok = await check_redis_health()
    is_ready = db_ok and redis_ok

    return JSONResponse(
        status_code=(
            status.HTTP_200_OK if is_ready else status.HTTP_503_SERVICE_UNAVAILABLE
        ),
        content={
            "success": is_ready,
            "data": {
                "status": "ready" if is_ready else "degraded",
                "checks": {
                    "postgres": "up" if db_ok else "down",
                    "redis": "up" if redis_ok else "down",
                },
            },
            "meta": {"request_id": request_id_ctx.get()},
        },
    )
