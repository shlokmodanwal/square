import ipaddress

from fastapi import APIRouter, Cookie, Depends, Request, Response, status

from app.core.config import get_settings
from app.core.dependencies import CurrentUser, DbSession
from app.core.logging import request_id_ctx
from app.core.rate_limit import rate_limit
from app.modules.auth.schemas import (
    ForgotPasswordRequest,
    LoginRequest,
    RegisterRequest,
    ResetPasswordRequest,
    TokenResponse,
    VerifyEmailRequest,
)
from app.modules.auth.service import AuthService
from app.modules.users.schemas import UserProfileResponse
from app.schemas.common import APIResponse, MessageResponse, ResponseMeta

router = APIRouter(prefix="/auth", tags=["Authentication"])

REFRESH_COOKIE_NAME = "square_refresh_token"


def _client_ip(request: Request) -> str | None:
    host = request.client.host if request.client else None
    if not host:
        return None
    try:
        return str(ipaddress.ip_address(host))
    except ValueError:
        return None


def _set_refresh_cookie(response: Response, raw_token: str) -> None:
    settings = get_settings()
    response.set_cookie(
        key=REFRESH_COOKIE_NAME,
        value=raw_token,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        domain=settings.COOKIE_DOMAIN,
        max_age=settings.REFRESH_TOKEN_EXPIRE_DAYS * 86400,
        path=f"{settings.API_V1_PREFIX}/auth",
    )


def _clear_refresh_cookie(response: Response) -> None:
    settings = get_settings()
    response.delete_cookie(
        key=REFRESH_COOKIE_NAME,
        httponly=True,
        secure=settings.COOKIE_SECURE,
        samesite=settings.COOKIE_SAMESITE,
        domain=settings.COOKIE_DOMAIN,
        path=f"{settings.API_V1_PREFIX}/auth",
    )


@router.post(
    "/register",
    status_code=status.HTTP_201_CREATED,
    response_model=APIResponse[TokenResponse],
    dependencies=[Depends(rate_limit(scope="auth_register", max_requests=5, window_seconds=60))],
)
async def register(
    payload: RegisterRequest,
    request: Request,
    response: Response,
    db: DbSession,
) -> APIResponse[TokenResponse]:
    settings = get_settings()
    user, access_token, raw_refresh = await AuthService(db).register(
        payload,
        user_agent=request.headers.get("User-Agent"),
        ip_address=_client_ip(request),
    )
    _set_refresh_cookie(response, raw_refresh)
    return APIResponse(
        data=TokenResponse(
            access_token=access_token,
            expires_in_seconds=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserProfileResponse.model_validate(user),
        ),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/login",
    response_model=APIResponse[TokenResponse],
    dependencies=[Depends(rate_limit(scope="auth_login", max_requests=10, window_seconds=60))],
)
async def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: DbSession,
) -> APIResponse[TokenResponse]:
    settings = get_settings()
    user, access_token, raw_refresh = await AuthService(db).login(
        payload,
        user_agent=request.headers.get("User-Agent"),
        ip_address=_client_ip(request),
    )
    _set_refresh_cookie(response, raw_refresh)
    return APIResponse(
        data=TokenResponse(
            access_token=access_token,
            expires_in_seconds=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserProfileResponse.model_validate(user),
        ),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/refresh",
    response_model=APIResponse[TokenResponse],
    dependencies=[Depends(rate_limit(scope="auth_refresh", max_requests=20, window_seconds=60))],
)
async def refresh_session(
    request: Request,
    response: Response,
    db: DbSession,
    refresh_cookie: str | None = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
) -> APIResponse[TokenResponse]:
    settings = get_settings()
    user, access_token, new_refresh = await AuthService(db).refresh(
        refresh_cookie,
        user_agent=request.headers.get("User-Agent"),
        ip_address=_client_ip(request),
    )
    _set_refresh_cookie(response, new_refresh)
    return APIResponse(
        data=TokenResponse(
            access_token=access_token,
            expires_in_seconds=settings.ACCESS_TOKEN_EXPIRE_MINUTES * 60,
            user=UserProfileResponse.model_validate(user),
        ),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post("/logout", response_model=APIResponse[MessageResponse])
async def logout(
    response: Response,
    db: DbSession,
    refresh_cookie: str | None = Cookie(default=None, alias=REFRESH_COOKIE_NAME),
) -> APIResponse[MessageResponse]:
    await AuthService(db).logout(refresh_cookie)
    _clear_refresh_cookie(response)
    return APIResponse(
        data=MessageResponse(message="Signed out successfully."),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/verify-email",
    response_model=APIResponse[UserProfileResponse],
    dependencies=[Depends(rate_limit(scope="auth_verify", max_requests=10, window_seconds=60))],
)
async def verify_email(
    payload: VerifyEmailRequest,
    db: DbSession,
) -> APIResponse[UserProfileResponse]:
    user = await AuthService(db).verify_email(payload.token)
    return APIResponse(
        data=UserProfileResponse.model_validate(user),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/resend-verification",
    response_model=APIResponse[MessageResponse],
    dependencies=[
        Depends(
            rate_limit(scope="auth_resend_verification", max_requests=3, window_seconds=60)
        )
    ],
)
async def resend_verification(
    current_user: CurrentUser,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    if not current_user.is_verified:
        await AuthService(db).send_verification_email(current_user)
    return APIResponse(
        data=MessageResponse(message="Verification email dispatched if needed."),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/forgot-password",
    response_model=APIResponse[MessageResponse],
    dependencies=[Depends(rate_limit(scope="auth_forgot", max_requests=3, window_seconds=60))],
)
async def forgot_password(
    payload: ForgotPasswordRequest,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    await AuthService(db).request_password_reset(payload.email)
    return APIResponse(
        data=MessageResponse(
            message="If an account matches that email, a password reset link has been sent."
        ),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.post(
    "/reset-password",
    response_model=APIResponse[MessageResponse],
    dependencies=[Depends(rate_limit(scope="auth_reset", max_requests=5, window_seconds=60))],
)
async def reset_password(
    payload: ResetPasswordRequest,
    db: DbSession,
) -> APIResponse[MessageResponse]:
    await AuthService(db).reset_password(payload.token, payload.new_password)
    return APIResponse(
        data=MessageResponse(message="Password has been reset. Please sign in."),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )


@router.get("/me", response_model=APIResponse[UserProfileResponse])
async def get_authenticated_me(
    current_user: CurrentUser,
) -> APIResponse[UserProfileResponse]:
    return APIResponse(
        data=UserProfileResponse.model_validate(current_user),
        meta=ResponseMeta(request_id=request_id_ctx.get()),
    )
