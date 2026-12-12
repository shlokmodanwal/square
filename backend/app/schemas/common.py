import math

from pydantic import BaseModel, ConfigDict


class BaseSchema(BaseModel):
    """Shared Pydantic base schema with ORM attribute hydration."""

    model_config = ConfigDict(from_attributes=True, populate_by_name=True)


class PaginationMeta(BaseModel):
    page: int
    page_size: int
    total_items: int
    total_pages: int

    @classmethod
    def build(cls, *, page: int, page_size: int, total_items: int) -> "PaginationMeta":
        total_pages = max(1, math.ceil(total_items / page_size)) if page_size > 0 else 1
        return cls(
            page=page,
            page_size=page_size,
            total_items=total_items,
            total_pages=total_pages,
        )


class ResponseMeta(BaseModel):
    request_id: str | None = None
    pagination: PaginationMeta | None = None


class APIResponse[T](BaseModel):
    """Standard API success envelope."""

    success: bool = True
    data: T
    meta: ResponseMeta = ResponseMeta()


class MessageResponse(BaseModel):
    message: str
