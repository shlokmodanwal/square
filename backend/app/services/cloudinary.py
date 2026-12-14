import hashlib
import re
import time
from typing import Any

from app.core.config import get_settings
from app.core.exceptions import SquareError

_SAFE_SUBFOLDER_RE = re.compile(r"^[a-z0-9_-]{1,32}$")
_SAFE_IMAGE_FORMATS = ("png", "jpg", "jpeg", "webp")


class CloudinaryService:
    """Adapter for generating signed direct-to-Cloudinary upload parameters."""

    def generate_upload_signature(
        self,
        *,
        subfolder: str = "custom-designs",
        allowed_formats: tuple[str, ...] = _SAFE_IMAGE_FORMATS,
    ) -> dict[str, Any]:
        if not _SAFE_SUBFOLDER_RE.match(subfolder):
            raise SquareError("Invalid upload subfolder.")

        settings = get_settings()
        if not (
            settings.CLOUDINARY_CLOUD_NAME
            and settings.CLOUDINARY_API_KEY
            and settings.CLOUDINARY_API_SECRET
        ):
            raise SquareError(
                "Cloudinary credentials are not configured.",
                code="SERVICE_UNAVAILABLE",
                status_code=503,
            )

        timestamp = int(time.time())
        folder = f"{settings.CLOUDINARY_UPLOAD_FOLDER}/{subfolder}"
        safe_formats = tuple(fmt for fmt in allowed_formats if fmt in _SAFE_IMAGE_FORMATS)
        if not safe_formats:
            safe_formats = _SAFE_IMAGE_FORMATS
        formats_str = ",".join(safe_formats)

        # Cloudinary expects parameters sorted alphabetically before signing
        to_sign = (
            f"allowed_formats={formats_str}&folder={folder}&timestamp={timestamp}"
            f"{settings.CLOUDINARY_API_SECRET}"
        )
        signature = hashlib.sha1(to_sign.encode("utf-8")).hexdigest()

        return {
            "cloud_name": settings.CLOUDINARY_CLOUD_NAME,
            "api_key": settings.CLOUDINARY_API_KEY,
            "timestamp": timestamp,
            "folder": folder,
            "allowed_formats": formats_str,
            "signature": signature,
            "upload_url": f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/image/upload",
        }
