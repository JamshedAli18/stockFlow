from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.routers import auth, categories, products, stock_movements, users
from app.routers.orders import purchase_router, sales_router
from app.routers.parties import customers_router, suppliers_router
from app.routers.reports import dashboard_router, reports_router

app = FastAPI(title=settings.APP_NAME, version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_list,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
    expose_headers=["Content-Disposition"],
)

for r in (auth.router, users.router, categories.router, products.router,
          suppliers_router, customers_router, purchase_router, sales_router,
          stock_movements.router, dashboard_router, reports_router):
    app.include_router(r)


@app.get("/health", tags=["Health"])
def health(db: Session = Depends(get_db)):
    db.execute(text("SELECT 1"))
    return {"status": "ok", "database": "connected"}
