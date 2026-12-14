import re
import time
import uuid
from collections.abc import AsyncGenerator, Awaitable, Callable
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import JSONResponse

from app.api.v1.router import api_v1_router
from app.core.config import get_settings
from app.core.database import engine
from app.core.exceptions import register_exception_handlers
from app.core.logging import configure_logging, get_logger, request_id_ctx
from app.core.redis import close_redis, init_redis

logger = get_logger(__name__)

_SAFE_REQUEST_ID_RE = re.compile(r"^[A-Za-z0-9._-]{1,64}$")
_COOKIE_MUTATION_SUFFIXES = ("/auth/refresh", "/auth/logout")


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncGenerator[None, None]:
    """Manage startup and shutdown lifecycle for Redis and SQLAlchemy pools."""
    settings = get_settings()
    configure_logging(settings.LOG_LEVEL)
    logger.info("startup_begin", env=settings.APP_ENV)

    try:
        await init_redis()
    except Exception as exc:
        logger.warning("redis_init_deferred", error=str(exc))

    yield

    await close_redis()
    await engine.dispose()
    logger.info("shutdown_complete")


def create_app() -> FastAPI:
    """FastAPI application factory."""
    settings = get_settings()

    app = FastAPI(
        title=settings.APP_NAME,
        version="0.1.0",
        docs_url="/docs" if settings.APP_ENV != "production" else None,
        redoc_url="/redoc" if settings.APP_ENV != "production" else None,
        openapi_url="/openapi.json" if settings.APP_ENV != "production" else None,
        lifespan=lifespan,
    )

    allowed_origins = {
        o.rstrip("/") for o in settings.CORS_ORIGINS if o.strip()
    }
    if settings.FRONTEND_BASE_URL:
        allowed_origins.add(settings.FRONTEND_BASE_URL.rstrip("/"))

    app.add_middleware(GZipMiddleware, minimum_size=1024)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.CORS_ORIGINS,
        allow_credentials=True,
        allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=[
            "Authorization",
            "Content-Type",
            "X-Guest-Token",
            "Idempotency-Key",
            "X-Request-ID",
            "X-Requested-With",
        ],
    )

    @app.middleware("http")
    async def request_context_middleware(
        request: Request,
        call_next: Callable[[Request], Awaitable[Response]],
    ) -> Response:
        raw_req_id = request.headers.get("X-Request-ID", "")
        req_id = (
            raw_req_id
            if _SAFE_REQUEST_ID_RE.match(raw_req_id)
            else f"req_{uuid.uuid4().hex[:12]}"
        )
        token = request_id_ctx.set(req_id)
        started = time.perf_counter()

        try:
            # Origin verification on cookie-credentialed auth session mutations
            if (
                request.method == "POST"
                and any(
                    request.url.path.endswith(suffix)
                    for suffix in _COOKIE_MUTATION_SUFFIXES
                )
            ):
                origin = request.headers.get("Origin")
                if origin and origin.rstrip("/") not in allowed_origins:
                    return JSONResponse(
                        status_code=403,
                        content={
                            "success": False,
                            "error": {
                                "code": "FORBIDDEN_ORIGIN",
                                "message": "Cross-site origin rejected.",
                                "details": [],
                            },
                        },
                    )

            response = await call_next(request)
            duration_ms = round((time.perf_counter() - started) * 1000, 2)
            response.headers["X-Request-ID"] = req_id
            response.headers["X-Content-Type-Options"] = "nosniff"
            response.headers["X-Frame-Options"] = "DENY"
            response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
            response.headers["Permissions-Policy"] = (
                "camera=(), microphone=(), geolocation=()"
            )
            if settings.APP_ENV == "production" or request.url.path not in (
                "/docs",
                "/redoc",
            ):
                response.headers["Content-Security-Policy"] = (
                    "default-src 'none'; frame-ancestors 'none'"
                )
            if settings.COOKIE_SECURE or settings.APP_ENV == "production":
                response.headers["Strict-Transport-Security"] = (
                    "max-age=31536000; includeSubDomains"
                )
            logger.info(
                "http_request",
                method=request.method,
                path=request.url.path,
                status_code=response.status_code,
                duration_ms=duration_ms,
            )
            return response
        finally:
            request_id_ctx.reset(token)

    register_exception_handlers(app)
    app.include_router(api_v1_router, prefix=settings.API_V1_PREFIX)
    return app


app = create_app()
