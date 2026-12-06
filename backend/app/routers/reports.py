import io
from datetime import date, datetime, timedelta
from typing import Literal

import pandas as pd
from fastapi import APIRouter, Depends, Query, Response
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import any_user, manager_or_admin
from app.models import OrderStatus, Product, PurchaseOrder, SalesOrder

dashboard_router = APIRouter(prefix="/dashboard", tags=["Dashboard"])
reports_router = APIRouter(prefix="/reports", tags=["Reports"])


# ---------- helpers ----------
def last_n_months(n: int) -> list[tuple[int, int]]:
    y, m = date.today().year, date.today().month
    months = []
    for _ in range(n):
        months.append((y, m))
        m -= 1
        if m == 0:
            m, y = 12, y - 1
    return list(reversed(months))


def sales_rows(db: Session, date_from: date | None, date_to: date | None, customer_id: int | None):
    q = (db.query(SalesOrder).options(joinedload(SalesOrder.customer))
         .filter(SalesOrder.status == OrderStatus.APPROVED))
    if date_from:
        q = q.filter(SalesOrder.approved_at >= date_from)
    if date_to:
        q = q.filter(SalesOrder.approved_at < date_to + timedelta(days=1))
    if customer_id:
        q = q.filter(SalesOrder.customer_id == customer_id)
    return [
        {"order_id": o.id, "date": o.approved_at.date().isoformat(),
         "customer": o.customer.name, "total": float(o.total)}
        for o in q.order_by(SalesOrder.approved_at).all()
    ]


def inventory_rows(db: Session):
    products = db.query(Product).options(joinedload(Product.category)).order_by(Product.sku).all()
    return [
        {"sku": p.sku, "name": p.name, "category": p.category.name,
         "stock_qty": p.stock_qty, "unit_price": float(p.unit_price),
         "stock_value": float(p.unit_price) * p.stock_qty,
         "low_stock": p.stock_qty <= p.reorder_level}
        for p in products
    ]


# ---------- dashboard ----------
@dashboard_router.get("/summary")
def dashboard_summary(db: Session = Depends(get_db), _=Depends(any_user)):
    month_start = date.today().replace(day=1)

    pending = (
        db.query(PurchaseOrder).filter(PurchaseOrder.status == OrderStatus.SUBMITTED).count()
        + db.query(SalesOrder).filter(SalesOrder.status == OrderStatus.SUBMITTED).count()
    )
    sales_this_month = (
        db.query(func.coalesce(func.sum(SalesOrder.total), 0))
        .filter(SalesOrder.status == OrderStatus.APPROVED, SalesOrder.approved_at >= month_start)
        .scalar()
    )
    low_stock = (
        db.query(Product).filter(Product.stock_qty <= Product.reorder_level)
        .order_by(Product.stock_qty).all()
    )

    # Monthly sales for the last 6 months (bucketed in Python - simple & DB-agnostic)
    months = last_n_months(6)
    first = datetime(months[0][0], months[0][1], 1)
    approved = (
        db.query(SalesOrder.approved_at, SalesOrder.total)
        .filter(SalesOrder.status == OrderStatus.APPROVED, SalesOrder.approved_at >= first).all()
    )
    buckets = {ym: 0.0 for ym in months}
    for approved_at, total in approved:
        key = (approved_at.year, approved_at.month)
        if key in buckets:
            buckets[key] += float(total)

    return {
        "total_products": db.query(Product).count(),
        "low_stock_count": len(low_stock),
        "pending_approvals": pending,
        "sales_this_month": float(sales_this_month),
        "sales_chart": [
            {"month": date(y, m, 1).strftime("%b %Y"), "sales": buckets[(y, m)]} for y, m in months
        ],
        "low_stock_items": [
            {"id": p.id, "sku": p.sku, "name": p.name,
             "stock_qty": p.stock_qty, "reorder_level": p.reorder_level}
            for p in low_stock
        ],
    }


# ---------- reports ----------
@reports_router.get("/sales")
def sales_report(
    date_from: date | None = Query(None, alias="from"),
    date_to: date | None = Query(None, alias="to"),
    customer_id: int | None = None,
    db: Session = Depends(get_db),
    _=Depends(manager_or_admin),
):
    rows = sales_rows(db, date_from, date_to, customer_id)
    return {"rows": rows, "order_count": len(rows), "grand_total": sum(r["total"] for r in rows)}


@reports_router.get("/inventory")
def inventory_report(db: Session = Depends(get_db), _=Depends(manager_or_admin)):
    rows = inventory_rows(db)
    return {"rows": rows, "total_stock_value": sum(r["stock_value"] for r in rows)}


@reports_router.get("/{report_type}/export")
def export_report(
    report_type: Literal["sales", "inventory"],
    fmt: Literal["csv", "xlsx"] = Query("csv", alias="format"),
    date_from: date | None = Query(None, alias="from"),
    date_to: date | None = Query(None, alias="to"),
    customer_id: int | None = None,
    db: Session = Depends(get_db),
    _=Depends(manager_or_admin),
):
    if report_type == "sales":
        rows = sales_rows(db, date_from, date_to, customer_id)
        columns = ["order_id", "date", "customer", "total"]
    else:
        rows = inventory_rows(db)
        columns = ["sku", "name", "category", "stock_qty", "unit_price", "stock_value", "low_stock"]

    df = pd.DataFrame(rows, columns=columns)
    filename = f"{report_type}_report_{date.today().isoformat()}.{fmt}"

    if fmt == "csv":
        content = df.to_csv(index=False).encode("utf-8")
        media = "text/csv"
    else:
        buf = io.BytesIO()
        df.to_excel(buf, index=False, sheet_name=report_type.capitalize(), engine="openpyxl")
        content = buf.getvalue()
        media = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"

    return Response(content=content, media_type=media,
                    headers={"Content-Disposition": f'attachment; filename="{filename}"'})
