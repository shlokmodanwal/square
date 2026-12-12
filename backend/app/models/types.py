from sqlalchemy import JSON, String, Text, Uuid
from sqlalchemy.dialects.postgresql import ARRAY, CITEXT, INET, JSONB

# Dialect-aware column types: native PostgreSQL in production/Alembic,
# clean fallbacks for SQLite unit tests
UUIDType = Uuid(as_uuid=True)
JSONBType = JSONB().with_variant(JSON(), "sqlite")
TextArrayType = ARRAY(Text()).with_variant(JSON(), "sqlite")
INETType = INET().with_variant(String(45), "sqlite")
CITextType = CITEXT().with_variant(String(320), "sqlite")
