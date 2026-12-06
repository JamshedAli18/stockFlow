from decimal import Decimal

from pydantic import BaseModel, ConfigDict, Field, computed_field


class CategoryCreate(BaseModel):
    name: str = Field(min_length=2, max_length=100)


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: int
    name: str


class ProductCreate(BaseModel):
    sku: str = Field(min_length=2, max_length=50)
    name: str = Field(min_length=2, max_length=150)
    category_id: int
    unit_price: Decimal = Field(ge=0, max_digits=12, decimal_places=2)
    reorder_level: int = Field(default=0, ge=0)
    opening_stock: int = Field(default=0, ge=0)


class ProductUpdate(BaseModel):
    """Stock is NOT editable here - it only changes through approved orders."""
    sku: str | None = Field(default=None, min_length=2, max_length=50)
    name: str | None = Field(default=None, min_length=2, max_length=150)
    category_id: int | None = None
    unit_price: Decimal | None = Field(default=None, ge=0, max_digits=12, decimal_places=2)
    reorder_level: int | None = Field(default=None, ge=0)


class ProductOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    sku: str
    name: str
    category_id: int
    category: CategoryOut | None = None
    unit_price: Decimal
    reorder_level: int
    stock_qty: int

    @computed_field
    @property
    def is_low_stock(self) -> bool:
        return self.stock_qty <= self.reorder_level
