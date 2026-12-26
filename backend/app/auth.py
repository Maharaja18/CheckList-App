import hashlib
import hmac
import os
import time

import jwt
from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pydantic import BaseModel

from .config import GOOGLE_CLIENT_ID, JWT_SECRET
from .db import User, get_db

router = APIRouter(prefix="/auth")
bearer = HTTPBearer()
FAILED: dict[str, list[float]] = {}  # phone -> times of wrong passwords


def hash_password(password: str, salt: bytes | None = None) -> str:
    salt = salt or os.urandom(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt, 600_000)
    return f"{salt.hex()}${digest.hex()}"


def check_password(password: str, stored: str) -> bool:
    salt = stored.split("$")[0]
    return hmac.compare_digest(hash_password(password, bytes.fromhex(salt)), stored)


def session_for(user: User) -> dict:
    token = jwt.encode({"sub": str(user.id), "exp": int(time.time()) + 12 * 3600}, JWT_SECRET, "HS256")
    return {"token": token, "name": user.name, "role": user.role}


class Login(BaseModel):
    name: str
    phone: str
    password: str


@router.post("/login")
def login(body: Login, db=Depends(get_db)):
    recent = [t for t in FAILED.get(body.phone, []) if t > time.time() - 900]
    if len(recent) >= 5:
        raise HTTPException(429, "Too many wrong attempts. Try again in 15 minutes.")
    user = db.query(User).filter_by(phone=body.phone.strip()).first()
    if (not user or user.name.strip().lower() != body.name.strip().lower()
            or not check_password(body.password, user.password_hash)):
        FAILED[body.phone] = recent + [time.time()]
        raise HTTPException(401, "Wrong name, phone number or password")
    FAILED.pop(body.phone, None)
    return session_for(user)


class GoogleLogin(BaseModel):
    id_token: str


@router.post("/google")
def google_login(body: GoogleLogin, db=Depends(get_db)):
    """Gmail login. Only for an admin whose email is already registered."""
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(400, "Gmail login is not configured")
    from google.auth.transport import requests
    from google.oauth2 import id_token

    try:
        info = id_token.verify_oauth2_token(body.id_token, requests.Request(), GOOGLE_CLIENT_ID)
    except ValueError:
        raise HTTPException(401, "Google login failed")
    user = db.query(User).filter_by(email=info.get("email"), role="admin").first()
    if not user or not info.get("email_verified"):
        raise HTTPException(403, "This Gmail account is not an admin")
    return session_for(user)


def current_user(cred: HTTPAuthorizationCredentials = Depends(bearer), db=Depends(get_db)) -> User:
    try:
        uid = int(jwt.decode(cred.credentials, JWT_SECRET, ["HS256"])["sub"])
    except (jwt.PyJWTError, KeyError, ValueError):
        raise HTTPException(401, "Please log in again")
    user = db.get(User, uid)
    if not user:
        raise HTTPException(401, "Please log in again")
    return user


def admin_only(user: User = Depends(current_user)) -> User:
    if user.role != "admin":
        raise HTTPException(403, "Admin only")
    return user
