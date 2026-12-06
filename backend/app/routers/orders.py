from dataclasses import dataclass
from datetime import date, datetime, timedelta
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.orm import Session, joinedload, selectinload

from app.core.database import get_db
from app.core.deps import any_user, manager_or_admin
from app.models import (
    Customer, MovementType, OrderStatus, Product, PurchaseOrder, PurchaseOrderItem,
    SalesOrder, SalesOrderItem, StockMovement, Supplier, User,
)
from app.schemas.common import Page
from app.schemas.order import OrderOut, PurchaseOrderIn, SalesOrderIn
from app.services.pagination import paginate


@dataclass
class OrderConfig:
    model: type
    item_model: type
    party_model: type
    party_field: str      # supplier_id / customer_id
    party_rel: str        # supplier / customer
    party_label: str
    movement: MovementType
    ref: str              # PO / SO
    in_schema: type


def to_out(o) -> dict:
    party = getattr(o, "supplier", None) or getattr(o, "customer", None)
    return {
        "id": o.id,
        "status": o.status,
        "total": o.total,
        "party_id": party.id,
        "party_name": party.name,
        "created_by": o.creator.name,
        "approved_by": o.approver.name if o.approver else None,
        "created_at": o.created_at,
        "approved_at": o.approved_at,
        "items": [
            {
                "id": i.id, "product_id": i.product_id, "sku": i.product.sku,
                "product_name": i.product.name, "qty": i.qty, "rate": i.rate,
                "amount": i.rate * i.qty,
            }
            for i in o.items
        ],
    }


def build_order_router(cfg: OrderConfig, prefix: str, tag: str) -> APIRouter:
    router = APIRouter(prefix=prefix, tags=[tag])
    Model, Item, InSchema = cfg.model, cfg.item_model, cfg.in_schema

    def query(db: Session):
        return db.query(Model).options(
            selectinload(Model.items).joinedload(Item.product),
            joinedload(getattr(Model, cfg.party_rel)),
            joinedload(Model.creator),
            joinedload(Model.approver),
        )

    def load(db: Session, order_id: int):
        o = query(db).filter(Model.id == order_id).first()
        if not o:
            raise HTTPException(404, "Order not found")
        return o

    def check_party(db: Session, data):
        party_id = getattr(data, cfg.party_field)
        if not db.get(cfg.party_model, party_id):
            raise HTTPException(400, f"{cfg.party_label} not found")
        return party_id

    def build_items(db: Session, items_in):
        ids = [i.product_id for i in items_in]
        if len(ids) != len(set(ids)):
            raise HTTPException(400, "Each product can appear only once per order")
        products = {p.id: p for p in db.query(Product).filter(Product.id.in_(ids)).all()}
        missing = set(ids) - products.keys()
        if missing:
            raise HTTPException(400, f"Product(s) not found: {sorted(missing)}")
        items, total = [], Decimal("0")
        for i in items_in:
            rate = i.rate if i.rate is not None else products[i.product_id].unit_price
            items.append(Item(product_id=i.product_id, qty=i.qty, rate=rate))
            total += rate * i.qty
        return items, total

    @router.get("", response_model=Page[OrderOut])
    def list_orders(
        order_status: OrderStatus | None = Query(None, alias="status"),
        party_id: int | None = None,
        date_from: date | None = None,
        date_to: date | None = None,
        page: int = Query(1, ge=1),
        size: int = Query(20, ge=1, le=100),
        db: Session = Depends(get_db),
        _=Depends(any_user),
    ):
        q = query(db)
        if order_status:
            q = q.filter(Model.status == order_status)
        if party_id:
            q = q.filter(getattr(Model, cfg.party_field) == party_id)
        if date_from:
            q = q.filter(Model.created_at >= date_from)
        if date_to:
            q = q.filter(Model.created_at < date_to + timedelta(days=1))
        result = paginate(q.order_by(Model.id.desc()), page, size)
        result["items"] = [to_out(o) for o in result["items"]]
        return result

    @router.get("/{order_id}", response_model=OrderOut)
    def get_order(order_id: int, db: Session = Depends(get_db), _=Depends(any_user)):
        return to_out(load(db, order_id))

    @router.post("", response_model=OrderOut, status_code=201)
    def create_order(data: InSchema, db: Session = Depends(get_db), user: User = Depends(any_user)):
        party_id = check_party(db, data)
        items, total = build_items(db, data.items)
        o = Model(status=OrderStatus.DRAFT, total=total, created_by=user.id, items=items)
        setattr(o, cfg.party_field, party_id)
        db.add(o)
        db.commit()
        return to_out(load(db, o.id))

    @router.put("/{order_id}", response_model=OrderOut)
    def update_order(order_id: int, data: InSchema, db: Session = Depends(get_db), _=Depends(any_user)):
        o = load(db, order_id)
        if o.status != OrderStatus.DRAFT:
            raise HTTPException(400, "Only draft orders can be edited")
        setattr(o, cfg.party_field, check_party(db, data))
        o.items, o.total = build_items(db, data.items)
        db.commit()
        return to_out(load(db, order_id))

    @router.post("/{order_id}/submit", response_model=OrderOut)
    def submit_order(order_id: int, db: Session = Depends(get_db), _=Depends(any_user)):
        o = load(db, order_id)
        if o.status != OrderStatus.DRAFT:
            raise HTTPException(400, "Only draft orders can be submitted")
        o.status = OrderStatus.SUBMITTED
        db.commit()
        return to_out(load(db, order_id))

    @router.post("/{order_id}/approve", response_model=OrderOut)
    def approve_order(order_id: int, db: Session = Depends(get_db), user: User = Depends(manager_or_admin)):
        o = load(db, order_id)
        if o.status != OrderStatus.SUBMITTED:
            raise HTTPException(400, "Only submitted orders can be approved")

        ids = [i.product_id for i in o.items]
        products = {p.id: p for p in db.query(Product).filter(Product.id.in_(ids)).with_for_update().all()}

        if cfg.movement == MovementType.OUT:
            short = []
            for i in o.items:
                p = products[i.product_id]
                if p.stock_qty < i.qty:
                    short.append(f"{p.sku} (available {p.stock_qty}, required {i.qty})")
            if short:
                raise HTTPException(400, "Not enough stock: " + ", ".join(short))

        for i in o.items:
            p = products[i.product_id]
            p.stock_qty += i.qty if cfg.movement == MovementType.IN else -i.qty
            db.add(StockMovement(product_id=p.id, type=cfg.movement, qty=i.qty,
                                 ref_type=cfg.ref, ref_id=o.id, user_id=user.id))

        o.status = OrderStatus.APPROVED
        o.approved_by = user.id
        o.approved_at = datetime.now()
        db.commit()
        return to_out(load(db, order_id))

    @router.post("/{order_id}/cancel", response_model=OrderOut)
    def cancel_order(order_id: int, db: Session = Depends(get_db), _=Depends(manager_or_admin)):
        o = load(db, order_id)
        if o.status not in (OrderStatus.DRAFT, OrderStatus.SUBMITTED):
            raise HTTPException(400, f"Cannot cancel an order that is {o.status.value}")
        o.status = OrderStatus.CANCELLED
        db.commit()
        return to_out(load(db, order_id))

    return router


purchase_router = build_order_router(
    OrderConfig(PurchaseOrder, PurchaseOrderItem, Supplier, "supplier_id", "supplier",
                "Supplier", MovementType.IN, "PO", PurchaseOrderIn),
    "/purchase-orders", "Purchase Orders",
)
sales_router = build_order_router(
    OrderConfig(SalesOrder, SalesOrderItem, Customer, "customer_id", "customer",
                "Customer", MovementType.OUT, "SO", SalesOrderIn),
    "/sales-orders", "Sales Orders",
)
