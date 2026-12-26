from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from . import auth, inspections, users
from .db import Base, engine

Base.metadata.create_all(engine)
app = FastAPI(title="Site Inspection Checklist API")
# Login uses a Bearer token (no cookies), so any origin may call the API.
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
for module in (auth, inspections, users):
    app.include_router(module.router)


@app.get("/")
def health():
    return {"status": "ok"}
