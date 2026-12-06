# StockFlow

**Inventory & Order Management System** built with FastAPI, MySQL and React.

StockFlow helps a small business manage products, suppliers, customers and stock. It handles purchase and sales orders through a role-based **approval workflow**, the same way ERP systems do.

---

## Features

- **Role-based access**: Admin, Manager and Staff, with JWT authentication
- **Product catalog**: products, categories, suppliers and customers with search and filters
- **Purchase & Sales Orders**: line items with automatic totals
- **Approval workflow**: `Draft → Submitted → Approved / Cancelled`
- **Automatic stock updates**: an approved purchase order adds stock, an approved sales order reduces it
- **Stock validation**: a sales order can't be approved without enough stock
- **Stock movement log**: every stock change is recorded with user and time
- **Dashboard**: key stats, a monthly sales chart and low-stock alerts
- **Reports**: sales and inventory reports, exportable to CSV or Excel

---

## Tech Stack

| Layer    | Technology                                           |
|----------|------------------------------------------------------|
| Backend  | FastAPI, SQLAlchemy, Pydantic, Alembic               |
| Database | MySQL / MariaDB                                      |
| Auth     | JWT, bcrypt                                          |
| Frontend | React (Vite), React Router, Axios, Tailwind, Recharts|
| Testing  | pytest                                               |

---

## User Roles

| Role        | Access                                              |
|-------------|-----------------------------------------------------|
| **Admin**   | Full access, including user management              |
| **Manager** | Approve or cancel orders, manage catalog, view reports |
| **Staff**   | Create and submit orders, view products and stock   |

---

## Order Workflow

```mermaid
flowchart LR
    A[Draft] -->|Submit| B[Submitted]
    B -->|Approve| C[Approved]
    A -->|Cancel| D[Cancelled]
    B -->|Cancel| D
```

---

## Database Design

```mermaid
erDiagram
    CATEGORIES ||--o{ PRODUCTS : has
    SUPPLIERS ||--o{ PURCHASE_ORDERS : receives
    CUSTOMERS ||--o{ SALES_ORDERS : places
    PURCHASE_ORDERS ||--|{ PURCHASE_ORDER_ITEMS : contains
    SALES_ORDERS ||--|{ SALES_ORDER_ITEMS : contains
    PRODUCTS ||--o{ PURCHASE_ORDER_ITEMS : in
    PRODUCTS ||--o{ SALES_ORDER_ITEMS : in
    PRODUCTS ||--o{ STOCK_MOVEMENTS : logs
    USERS ||--o{ STOCK_MOVEMENTS : records
```

---

## Screenshots

| Dashboard | Order Approval |
|-----------|----------------|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Order](docs/screenshots/order-detail.png) |

| Products | Reports |
|----------|---------|
| ![Products](docs/screenshots/products.png) | ![Reports](docs/screenshots/reports.png) |

---

## Getting Started

### Prerequisites
- Python 3.11+
- Node.js 20+
- MySQL or MariaDB (XAMPP works)

### 1. Database

```sql
CREATE DATABASE stockflow;
CREATE USER 'stockflow'@'localhost' IDENTIFIED BY 'stockflow';
GRANT ALL PRIVILEGES ON stockflow.* TO 'stockflow'@'localhost';
```

### 2. Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
alembic upgrade head
python -m app.seed
uvicorn app.main:app --reload
```

API docs: http://localhost:8000/docs

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

App: http://localhost:5173

---

## Demo Accounts

| Role    | Email                  | Password    |
|---------|------------------------|-------------|
| Admin   | admin@stockflow.com    | Admin@123   |
| Manager | manager@stockflow.com  | Manager@123 |
| Staff   | staff@stockflow.com    | Staff@123   |

---

## Running Tests

```bash
cd backend
pytest -v
```

The tests cover authentication, role permissions, the approval workflow and stock validation.

---

## Author

**Jamshed Ali**
GitHub: [@JamshedAli18](https://github.com/JamshedAli18)