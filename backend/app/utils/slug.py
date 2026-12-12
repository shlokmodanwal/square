import re
import unicodedata


def slugify(value: str) -> str:
    """Convert arbitrary text into a clean URL-safe lowercase slug."""
    normalized = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    cleaned = re.sub(r"[^a-zA-Z0-9\s-]", "", normalized).strip().lower()
    return re.sub(r"[-\s]+", "-", cleaned)
