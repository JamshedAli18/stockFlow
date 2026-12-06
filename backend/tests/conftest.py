import pytest
from fastapi.testclient import TestClient
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from app.core.database import Base, get_db
from app.core.security import hash_password
from app.main import app
from app.models import Category, Customer, Product, Role, Supplier, User

engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
TestingSession = sessionmaker(bind=engine, autoflush=False, autocommit=False)


def override_get_db():
    db = TestingSession()
    try:
        yield db
    finally:
        db.close()


app.dependency_overrides[get_db] = override_get_db


@pytest.fixture()
def client():
    Base.metadata.drop_all(engine)
    Base.metadata.create_all(engine)

    db = TestingSession()
    pw = hash_password("pass123")
    db.add_all([
        User(name="Admin", email="admin@test.com", password_hash=pw, role=Role.ADMIN),
        User(name="Manager", email="manager@test.com", password_hash=pw, role=Role.MANAGER),
        User(name="Staff", email="staff@test.com", password_hash=pw, role=Role.STAFF),
    ])
    cat = Category(name="General")
    db.add(cat)
    db.flush()
    db.add(Product(sku="P-1", name="Mouse", category_id=cat.id, unit_price=100, reorder_level=5, stock_qty=10))
    db.add_all([Supplier(name="Test Supplier"), Customer(name="Test Customer")])
    db.commit()
    db.close()

    with TestClient(app) as c:
        yield c


@pytest.fixture()
def login(client):
    def _login(role: str) -> dict:
        r = client.post("/auth/login", data={"username": f"{role}@test.com", "password": "pass123"})
        assert r.status_code == 200, r.text
        return {"Authorization": f"Bearer {r.json()['access_token']}"}
    return _login
