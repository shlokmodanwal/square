from functools import lru_cache
from typing import Annotated, Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, NoDecode, SettingsConfigDict

_INSECURE_JWT_PLACEHOLDER = "dev-insecure-change-me-in-production-min-32-chars"


class Settings(BaseSettings):
    """Typed application settings loaded from environment variables."""

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=False,
        extra="ignore",
    )

    APP_NAME: str = "SQUARE API"
    APP_ENV: Literal["development", "staging", "production", "test"] = "development"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"
    LOG_LEVEL: str = "INFO"

    CORS_ORIGINS: Annotated[list[str], NoDecode] = ["http://localhost:3000"]
    FRONTEND_BASE_URL: str = "http://localhost:3000"

    DATABASE_URL: str = (
        "postgresql+asyncpg://square_user:square_dev_pass@localhost:5432/square_db"
    )
    DATABASE_POOL_SIZE: int = 10
    DATABASE_MAX_OVERFLOW: int = 20

    REDIS_URL: str = "redis://:square_redis_pass@localhost:6379/0"
    CELERY_BROKER_URL: str = "redis://:square_redis_pass@localhost:6379/1"
    CELERY_RESULT_BACKEND: str = "redis://:square_redis_pass@localhost:6379/2"

    JWT_SECRET_KEY: str = _INSECURE_JWT_PLACEHOLDER
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 14
    COOKIE_DOMAIN: str | None = None
    COOKIE_SECURE: bool = False
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"

    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""

    CLOUDINARY_CLOUD_NAME: str = ""
    CLOUDINARY_API_KEY: str = ""
    CLOUDINARY_API_SECRET: str = ""
    CLOUDINARY_UPLOAD_FOLDER: str = "square"

    EMAIL_PROVIDER: str = "smtp"
    SMTP_HOST: str = "localhost"
    SMTP_PORT: int = 1025
    SMTP_USERNAME: str = ""
    SMTP_PASSWORD: str = ""
    EMAIL_FROM_NAME: str = "SQUARE"
    EMAIL_FROM_ADDRESS: str = "no-reply@square.example.com"

    RATE_LIMIT_ENABLED: bool = True
    RATE_LIMIT_FAIL_CLOSED: bool = False
    INVENTORY_RESERVATION_TTL_MINUTES: int = 15

    @field_validator("CORS_ORIGINS", mode="before")
    @classmethod
    def parse_cors_origins(cls, value: str | list[str]) -> list[str]:
        if isinstance(value, str):
            stripped = value.strip()
            if stripped.startswith("["):
                import json

                loaded = json.loads(stripped)
                if isinstance(loaded, list):
                    return [str(origin).strip() for origin in loaded if str(origin).strip()]
            return [origin.strip() for origin in stripped.split(",") if origin.strip()]
        return value

    @model_validator(mode="after")
    def validate_deployed_security(self) -> "Settings":
        """Fail fast if staging/production boots with insecure dev defaults."""
        if self.APP_ENV not in ("staging", "production"):
            return self

        if (
            not self.JWT_SECRET_KEY
            or self.JWT_SECRET_KEY == _INSECURE_JWT_PLACEHOLDER
            or len(self.JWT_SECRET_KEY.strip()) < 32
        ):
            raise ValueError(
                "JWT_SECRET_KEY must be set to a unique random secret of at least "
                "32 characters in staging/production."
            )

        if self.DEBUG:
            raise ValueError("DEBUG must be False in staging/production.")

        if "*" in self.CORS_ORIGINS:
            raise ValueError("Wildcard '*' in CORS_ORIGINS is not permitted in staging/production.")

        if "square_dev_pass" in self.DATABASE_URL:
            raise ValueError(
                "Default dev DATABASE_URL password cannot be used in staging/production."
            )

        if "square_redis_pass" in self.REDIS_URL:
            raise ValueError("Default dev REDIS_URL password cannot be used in staging/production.")

        if self.APP_ENV == "production" and not self.COOKIE_SECURE:
            raise ValueError("COOKIE_SECURE must be True in production.")

        if self.COOKIE_SAMESITE == "none" and not self.COOKIE_SECURE:
            raise ValueError("COOKIE_SECURE must be True when COOKIE_SAMESITE='none'.")

        return self


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    """Return cached singleton application settings."""
    return Settings()
