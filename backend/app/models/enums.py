import enum

from sqlalchemy import Enum as SAEnum


class Role(str, enum.Enum):
    ADMIN = "admin"
    MANAGER = "manager"
    STAFF = "staff"


class OrderStatus(str, enum.Enum):
    DRAFT = "draft"
    SUBMITTED = "submitted"
    APPROVED = "approved"
    CANCELLED = "cancelled"


class MovementType(str, enum.Enum):
    IN = "IN"
    OUT = "OUT"


def db_enum(enum_cls):
    """Store enum VALUES (e.g. 'admin') in the DB instead of names."""
    return SAEnum(
        enum_cls,
        values_callable=lambda e: [m.value for m in e],
        native_enum=True,
        validate_strings=True,
    )
