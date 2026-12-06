from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import or_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.core.database import get_db
from app.core.deps import any_user, manager_or_admin
from app.models import Customer, Supplier
from app.schemas.common import Page
from app.schemas.party import PartyCreate, PartyOut, PartyUpdate
from app.services.pagination import paginate


def build_party_router(model, prefix: str, tag: str, label: str) -> APIRouter:
    """Suppliers and customers share the same fields, so one factory builds both routers."""
    router = APIRouter(prefix=prefix, tags=[tag])

    def get_or_404(db: Session, item_id: int):
        obj = db.get(model, item_id)
        if not obj:
            raise HTTPException(status.HTTP_404_NOT_FOUND, f"{label} not found")
        return obj

    @router.get("", response_model=Page[PartyOut])
    def list_items(
        search: str | None = None,
        page: int = Query(1, ge=1),
        size: int = Query(20, ge=1, le=100),
        db: Session = Depends(get_db),
        _=Depends(any_user),
    ):
        q = db.query(model)
        if search:
            like = f"%{search.strip()}%"
            q = q.filter(or_(model.name.ilike(like), model.phone.ilike(like), model.email.ilike(like)))
        return paginate(q.order_by(model.id), page, size)

    @router.get("/{item_id}", response_model=PartyOut)
    def get_item(item_id: int, db: Session = Depends(get_db), _=Depends(any_user)):
        return get_or_404(db, item_id)

    @router.post("", response_model=PartyOut, status_code=status.HTTP_201_CREATED)
    def create_item(data: PartyCreate, db: Session = Depends(get_db), _=Depends(manager_or_admin)):
        obj = model(**data.model_dump())
        obj.name = obj.name.strip()
        db.add(obj)
        db.commit()
        db.refresh(obj)
        return obj

    @router.put("/{item_id}", response_model=PartyOut)
    def update_item(item_id: int, data: PartyUpdate, db: Session = Depends(get_db),
                    _=Depends(manager_or_admin)):
        obj = get_or_404(db, item_id)
        for field, value in data.model_dump(exclude_unset=True).items():
            if field == "name" and value is None:
                continue
            setattr(obj, field, value.strip() if isinstance(value, str) else value)
        db.commit()
        db.refresh(obj)
        return obj

    @router.delete("/{item_id}", status_code=status.HTTP_204_NO_CONTENT)
    def delete_item(item_id: int, db: Session = Depends(get_db), _=Depends(manager_or_admin)):
        obj = get_or_404(db, item_id)
        db.delete(obj)
        try:
            db.commit()
        except IntegrityError:
            db.rollback()
            raise HTTPException(status.HTTP_409_CONFLICT, f"{label} is used in orders and cannot be deleted")

    return router


suppliers_router = build_party_router(Supplier, "/suppliers", "Suppliers", "Supplier")
customers_router = build_party_router(Customer, "/customers", "Customers", "Customer")
