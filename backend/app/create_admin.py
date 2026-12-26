"""Create the first admin:  python -m app.create_admin"""
from getpass import getpass

from .auth import hash_password
from .db import Base, Session, User, engine

Base.metadata.create_all(engine)
name = input("Admin name: ").strip()
phone = input("Phone number: ").strip()
email = input("Gmail address (optional): ").strip() or None
password = getpass("Password (8+ characters): ")
if not name or not phone or len(password) < 8:
    raise SystemExit("Name, phone and a password of 8+ characters are required")
with Session() as db:
    if db.query(User).filter_by(phone=phone).first():
        raise SystemExit("This phone number is already registered")
    db.add(User(name=name, phone=phone, email=email, role="admin", password_hash=hash_password(password)))
    db.commit()
print("Admin created")
