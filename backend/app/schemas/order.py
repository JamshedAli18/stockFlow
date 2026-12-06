from datetime import datetime
from decimal import Decimal

from pydantic import BaseModel, Field

from app.models.enums import MovementType, OrderStatus


class OrderItemIn(BaseModel):
    product_id: int
    qty: int = Field(gt=0)
    rate: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)  # defaults to product price


class PurchaseOrderIn(BaseModel):
    supplier_id: int
    items: list[OrderItemIn] = Field(min_length=1)


class SalesOrderIn(BaseModel):
    customer_id: int
    items: list[OrderItemIn] = Field(min_length=1)


class OrderItemOut(BaseModel):
    id: int
    product_id: int
    sku: str
    product_name: str
    qty: int
    rate: Decimal
    amount: Decimal


class OrderOut(BaseModel):
    id: int
    status: OrderStatus
    total: Decimal
    party_id: int
    party_name: str
    created_by: str
    approved_by: str | None
    created_at: datetime
    approved_at: datetime | None
    items: list[OrderItemOut]


class StockMovementOut(BaseModel):
    id: int
    product_id: int
    sku: str
    product_name: str
    type: MovementType
    qty: int
    ref_type: str
    ref_id: int | None
    user_name: str
    created_at: datetime
