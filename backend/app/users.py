from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field

from .auth import admin_only, hash_password
from .db import User, get_db

router = APIRouter(prefix="/admin/users", dependencies=[Depends(admin_only)])


class NewUser(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    phone: str = Field(min_length=6, max_length=20)
    password: str = Field(min_length=8)


@router.get("")
def employees(db=Depends(get_db)):
    return [{"id": u.id, "name": u.name, "phone": u.phone}
            for u in db.query(User).filter_by(role="employee").order_by(User.name)]


@router.post("")
def add_employee(body: NewUser, db=Depends(get_db)):
    if db.query(User).filter_by(phone=body.phone.strip()).first():
        raise HTTPException(409, "This phone number is already registered")
    db.add(User(name=body.name.strip(), phone=body.phone.strip(), role="employee",
                password_hash=hash_password(body.password)))
    db.commit()
    return {"ok": True}


@router.delete("/{uid}")
def remove_employee(uid: int, db=Depends(get_db)):
    user = db.get(User, uid)
    if not user or user.role != "employee":
        raise HTTPException(404, "Not found")
    db.delete(user)
    db.commit()
    return {"ok": True}
