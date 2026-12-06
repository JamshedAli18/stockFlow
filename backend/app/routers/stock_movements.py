from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session, joinedload

from app.core.database import get_db
from app.core.deps import any_user
from app.models import MovementType, StockMovement
from app.schemas.common import Page
from app.schemas.order import StockMovementOut
from app.services.pagination import paginate

router = APIRouter(prefix="/stock-movements", tags=["Stock Movements"])


@router.get("", response_model=Page[StockMovementOut])
def list_movements(
    product_id: int | None = None,
    movement_type: MovementType | None = Query(None, alias="type"),
    page: int = Query(1, ge=1),
    size: int = Query(20, ge=1, le=100),
    db: Session = Depends(get_db),
    _=Depends(any_user),
):
    q = db.query(StockMovement).options(joinedload(StockMovement.product), joinedload(StockMovement.user))
    if product_id:
        q = q.filter(StockMovement.product_id == product_id)
    if movement_type:
        q = q.filter(StockMovement.type == movement_type)
    result = paginate(q.order_by(StockMovement.id.desc()), page, size)
    result["items"] = [
        {
            "id": m.id, "product_id": m.product_id, "sku": m.product.sku,
            "product_name": m.product.name, "type": m.type, "qty": m.qty,
            "ref_type": m.ref_type, "ref_id": m.ref_id, "user_name": m.user.name,
            "created_at": m.created_at,
        }
        for m in result["items"]
    ]
    return result
