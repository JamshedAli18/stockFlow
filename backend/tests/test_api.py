def test_login_and_me(client, login):
    headers = login("staff")
    r = client.get("/auth/me", headers=headers)
    assert r.status_code == 200
    assert r.json()["role"] == "staff"


def test_login_wrong_password(client):
    r = client.post("/auth/login", data={"username": "admin@test.com", "password": "wrong"})
    assert r.status_code == 401


def test_role_check_on_product_create(client, login):
    body = {"sku": "P-2", "name": "Keyboard", "category_id": 1, "unit_price": 200}
    assert client.post("/products", json=body, headers=login("staff")).status_code == 403
    r = client.post("/products", json=body, headers=login("manager"))
    assert r.status_code == 201
    assert r.json()["sku"] == "P-2"


def test_purchase_order_approval_adds_stock(client, login):
    staff, manager = login("staff"), login("manager")

    po = client.post("/purchase-orders", json={"supplier_id": 1, "items": [{"product_id": 1, "qty": 5}]},
                     headers=staff).json()
    assert po["status"] == "draft"
    assert client.post(f"/purchase-orders/{po['id']}/submit", headers=staff).json()["status"] == "submitted"

    # staff cannot approve
    assert client.post(f"/purchase-orders/{po['id']}/approve", headers=staff).status_code == 403

    r = client.post(f"/purchase-orders/{po['id']}/approve", headers=manager)
    assert r.json()["status"] == "approved"
    assert client.get("/products/1", headers=staff).json()["stock_qty"] == 15

    moves = client.get("/stock-movements?product_id=1", headers=staff).json()["items"]
    assert moves[0]["type"] == "IN" and moves[0]["ref_type"] == "PO"


def test_sales_order_blocked_when_not_enough_stock(client, login):
    staff, manager = login("staff"), login("manager")

    so = client.post("/sales-orders", json={"customer_id": 1, "items": [{"product_id": 1, "qty": 50}]},
                     headers=staff).json()
    client.post(f"/sales-orders/{so['id']}/submit", headers=staff)

    r = client.post(f"/sales-orders/{so['id']}/approve", headers=manager)
    assert r.status_code == 400
    assert "Not enough stock" in r.json()["detail"]
    assert client.get("/products/1", headers=staff).json()["stock_qty"] == 10


def test_approved_order_cannot_be_edited(client, login):
    staff, manager = login("staff"), login("manager")
    body = {"customer_id": 1, "items": [{"product_id": 1, "qty": 2}]}

    so = client.post("/sales-orders", json=body, headers=staff).json()
    client.post(f"/sales-orders/{so['id']}/submit", headers=staff)
    client.post(f"/sales-orders/{so['id']}/approve", headers=manager)

    r = client.put(f"/sales-orders/{so['id']}", json=body, headers=staff)
    assert r.status_code == 400
    assert client.get("/products/1", headers=staff).json()["stock_qty"] == 8
