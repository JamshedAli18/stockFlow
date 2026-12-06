from decimal import Decimal

from app.core.database import SessionLocal
from app.core.security import hash_password
from app.models import (
    Category, Customer, MovementType, Product, Role, StockMovement, Supplier, User,
)


def run():
    db = SessionLocal()
    try:
        if db.query(User).first():
            print("Seed skipped: data already exists.")
            return

        admin = User(name="Ali Admin", email="admin@stockflow.com",
                     password_hash=hash_password("Admin@123"), role=Role.ADMIN)
        manager = User(name="Sara Manager", email="manager@stockflow.com",
                       password_hash=hash_password("Manager@123"), role=Role.MANAGER)
        staff = User(name="Usman Staff", email="staff@stockflow.com",
                     password_hash=hash_password("Staff@123"), role=Role.STAFF)
        db.add_all([admin, manager, staff])
        db.flush()

        cats = {n: Category(name=n) for n in ["Electronics", "Stationery", "Furniture", "Cleaning"]}
        db.add_all(cats.values())
        db.flush()

        # sku, name, category, price, reorder_level, opening stock
        products = [
            ("ELEC-001", "Wireless Mouse", "Electronics", 1500, 10, 45),
            ("ELEC-002", "USB Keyboard", "Electronics", 2200, 10, 8),
            ("ELEC-003", "27in Monitor", "Electronics", 42000, 3, 6),
            ("STAT-001", "A4 Paper Ream", "Stationery", 1200, 20, 120),
            ("STAT-002", "Ballpoint Pen Box", "Stationery", 450, 15, 12),
            ("FURN-001", "Office Chair", "Furniture", 18500, 5, 14),
            ("FURN-002", "Study Table", "Furniture", 24000, 3, 2),
            ("CLEN-001", "Floor Cleaner 5L", "Cleaning", 1800, 10, 30),
        ]
        for sku, name, cat, price, reorder, stock in products:
            p = Product(sku=sku, name=name, category_id=cats[cat].id,
                        unit_price=Decimal(price), reorder_level=reorder, stock_qty=stock)
            db.add(p)
            db.flush()
            if stock > 0:
                db.add(StockMovement(product_id=p.id, type=MovementType.IN, qty=stock,
                                     ref_type="OPENING", ref_id=None, user_id=admin.id))

        db.add_all([
            Supplier(name="TechSource Traders", phone="0300-1112233",
                     email="sales@techsource.pk", address="Hall Road, Lahore"),
            Supplier(name="PaperLine Distributors", phone="0321-4455667",
                     email="orders@paperline.pk", address="Urdu Bazaar, Karachi"),
            Supplier(name="WoodCraft Furniture", phone="0333-9988776",
                     email="info@woodcraft.pk", address="Industrial Area, Islamabad"),
        ])
        db.add_all([
            Customer(name="Bright Future School", phone="0301-2223344",
                     email="admin@brightfuture.edu.pk", address="Gulberg, Lahore"),
            Customer(name="Nexa Software House", phone="0345-6677889",
                     email="ops@nexasoft.pk", address="Shahrah-e-Faisal, Karachi"),
            Customer(name="City Clinic", phone="0312-5566778",
                     email="store@cityclinic.pk", address="Blue Area, Islamabad"),
        ])

        db.commit()
        print("Seed complete.")
        print("  admin@stockflow.com   / Admin@123")
        print("  manager@stockflow.com / Manager@123")
        print("  staff@stockflow.com   / Staff@123")
    finally:
        db.close()


if __name__ == "__main__":
    run()
