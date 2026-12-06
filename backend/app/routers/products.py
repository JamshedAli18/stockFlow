from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import any_user, manager_or_admin
from app.models import (
    Category, MovementType, Product, PurchaseOrderItem, SalesOrderItem, StockMovement, User,
)
from app.schemas.catalog import ProductCreate, ProductOut, ProductUpdate
from app.schemas.common import Page
from app.services.pagination import paginate

router = APIRouter(prefix="/products", tags=["Products"])


def _get_or_404(db: Session, product_id: int) -> Product:
    p = db.query(Product).options(joinedload(Product.category)).filter(Product.id == product_id).first()
    if not p:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Product not found")
    return p


@router.get("", response_model=Page[ProductOut])
def list_products(
    search: str | None = None,
    category_id: int | None = None,
    low_stock: bool = False,
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _=Depends(any_user),
):
    q = db.query(Product).options(joinedload(Product.category))
    if search:
        like = f"%{search.strip()}%"
        q = q.filter(or_(Product.name.ilike(like), Product.sku.ilike(like)))
    if category_id:
        q = q.filter(Product.category_id == category_id)
    if low_stock:
        q = q.filter(Product.stock_qty <= Product.reorder_level)
    return paginate(q.order_by(Product.id), page, size)


@router.get("/{product_id}", response_model=ProductOut)
def get_product(product_id: int, db: Session = Depends(get_db), _=Depends(any_user)):
    return _get_or_404(db, product_id)


@router.post("", response_model=ProductOut, status_code=status.HTTP_201_CREATED)
def create_product(data: ProductCreate, db: Session = Depends(get_db),
                   user: User = Depends(manager_or_admin)):
    sku = data.sku.strip().upper()
    if db.query(Product).filter(Product.sku == sku).first():
        raise HTTPException(status.HTTP_409_CONFLICT, f"SKU '{sku}' already exists")
    if not db.get(Category, data.category_id):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Category not found")

    p = Product(
        sku=sku,
        name=data.name.strip(),
        category_id=data.category_id,
        unit_price=data.unit_price,
        reorder_level=data.reorder_level,
        stock_qty=data.opening_stock,
    )
    db.add(p)
    db.flush()
    if data.opening_stock > 0:
        db.add(StockMovement(product_id=p.id, type=MovementType.IN, qty=data.opening_stock,
                             ref_type="OPENING", ref_id=None, user_id=user.id))
    db.commit()
    return _get_or_404(db, p.id)


@router.put("/{product_id}", response_model=ProductOut)
def update_product(product_id: int, data: ProductUpdate, db: Session = Depends(get_db),
                   _=Depends(manager_or_admin)):
    p = _get_or_404(db, product_id)
    changes = data.model_dump(exclude_unset=True)

    if "sku" in changes and changes["sku"]:
        sku = changes["sku"].strip().upper()
        dup = db.query(Product).filter(Product.sku == sku, Product.id != product_id).first()
        if dup:
            raise HTTPException(status.HTTP_409_CONFLICT, f"SKU '{sku}' already exists")
        changes["sku"] = sku
    if "category_id" in changes and not db.get(Category, changes["category_id"]):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Category not found")
    if "name" in changes and changes["name"]:
        changes["name"] = changes["name"].strip()

    for field, value in changes.items():
        if value is not None:
            setattr(p, field, value)
    db.commit()
    return _get_or_404(db, product_id)


@router.delete("/{product_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_product(product_id: int, db: Session = Depends(get_db), _=Depends(manager_or_admin)):
    p = _get_or_404(db, product_id)
    used = (
        db.query(PurchaseOrderItem).filter(PurchaseOrderItem.product_id == product_id).first()
        or db.query(SalesOrderItem).filter(SalesOrderItem.product_id == product_id).first()
    )
    if used:
        raise HTTPException(status.HTTP_409_CONFLICT, "Product is used in orders and cannot be deleted")
    db.query(StockMovement).filter(StockMovement.product_id == product_id).delete()
    db.delete(p)
    db.commit()
