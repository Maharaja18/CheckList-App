import os
from pathlib import Path
from dotenv import load_dotenv

BASE = Path(__file__).resolve().parent.parent
load_dotenv(BASE / ".env")

JWT_SECRET = os.getenv("JWT_SECRET", "")
if len(JWT_SECRET) < 32:
    raise RuntimeError("Set JWT_SECRET (32+ characters) in backend/.env. See .env.example")

DATABASE_URL = os.getenv("DATABASE_URL", "sqlite:///./storage/app.db")
STORAGE = os.getenv("STORAGE", "local")
STORAGE_DIR = Path(os.getenv("STORAGE_DIR", str(BASE / "storage")))
STORAGE_DIR.mkdir(exist_ok=True)
DRIVE_TOKEN_FILE = BASE / os.getenv("DRIVE_TOKEN_FILE", "drive_token.json")
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
CHECKLIST_DIR = BASE / "data" / "checklists"
