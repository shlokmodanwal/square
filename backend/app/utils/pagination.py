from dataclasses import dataclass


@dataclass(frozen=True, slots=True)
class PaginationParams:
    page: int = 1
    page_size: int = 20

    @property
    def offset(self) -> int:
        return max(0, (self.page - 1) * self.page_size)


def clamp_pagination(page: int = 1, page_size: int = 20, max_size: int = 100) -> PaginationParams:
    """Normalize incoming pagination query parameters into safe bounds."""
    safe_page = max(1, page)
    safe_size = max(1, min(page_size, max_size))
    return PaginationParams(page=safe_page, page_size=safe_size)
