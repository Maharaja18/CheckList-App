import io
import json
import os
import tempfile
import uuid

tmp = tempfile.mkdtemp()
os.environ.update(JWT_SECRET="test-secret-" * 4, DATABASE_URL=f"sqlite:///{tmp}/t.db", STORAGE="local")

from fastapi.testclient import TestClient
from PIL import Image

from app.auth import hash_password
from app.checklists import CHECKLISTS
from app.db import Session, User, normalize_database_url
from app.main import app
from app.storage import LocalStorage

LocalStorage.root = __import__("pathlib").Path(tmp) / "files"
client = TestClient(app)


def test_render_postgres_urls_use_psycopg_driver():
    assert normalize_database_url("postgres://user:pass@db.example/app") == (
        "postgresql+psycopg://user:pass@db.example/app"
    )
    assert normalize_database_url("postgresql://user:pass@db.example/app") == (
        "postgresql+psycopg://user:pass@db.example/app"
    )
    assert normalize_database_url("sqlite:///./storage/app.db") == "sqlite:///./storage/app.db"


def token(name, phone):
    r = client.post("/auth/login", json={"name": name, "phone": phone, "password": "password123"})
    assert r.status_code == 200, r.text
    return {"Authorization": "Bearer " + r.json()["token"]}


def answer_all(checklist):
    out, seen = {}, {}
    for s in checklist["sections"]:
        for q in s["questions"]:
            c = q.get("show_if")
            if c and seen.get(c["id"]) != c["answer"]:
                continue
            good = "NO" if q["problem_answer"] == "YES" else "YES"
            seen[q["id"]] = good
            out[q["id"]] = {"answer": good, "detail": "x" if q.get("detail") else ""}
    return out


def test_full_flow():
    with Session() as db:
        db.add(User(name="Boss", phone="9000000001", role="admin", password_hash=hash_password("password123")))
        db.commit()
    admin = token("Boss", "9000000001")
    new = {"name": "Ravi", "phone": "9000000002", "password": "password123"}
    assert client.post("/admin/users", json=new, headers=admin).status_code == 200
    ravi = token("Ravi", "9000000002")
    assert client.get("/admin/inspections", headers=ravi).status_code == 403
    assert client.get("/admin/inspections/export.xlsx", headers=ravi).status_code == 403

    picture = io.BytesIO()
    Image.new("RGB", (400, 300), "gray").save(picture, "JPEG")
    for checklist in CHECKLISTS.values():
        body = {"id": str(uuid.uuid4()), "checklist_id": checklist["id"],
                "info": {k: "A1" for k in checklist["info_fields"]}, "answers": answer_all(checklist),
                "tables": {t["id"]: [{t["columns"][0]: "1"}] for t in checklist["tables"]}}
        files = []
        if body["answers"]:
            first = next(iter(body["answers"]))
            files = [("photos", (f"{first}.jpg", picture.getvalue(), "image/jpeg"))]
        r = client.post("/inspections", data={"payload": json.dumps(body)}, files=files, headers=ravi)
        assert r.status_code == 200, (checklist["id"], r.text)
        again = client.post("/inspections", data={"payload": json.dumps(body)}, headers=ravi)
        assert again.status_code == 200
        pdf = client.get(f"/admin/inspections/{body['id']}/files/report.pdf", headers=admin)
        assert pdf.content.startswith(b"%PDF")
    assert len(client.get("/admin/inspections", headers=admin).json()) == len(CHECKLISTS)
    exported = client.get("/admin/inspections/export.xlsx", headers=admin)
    assert exported.status_code == 200
    assert "spreadsheetml" in exported.headers["content-type"]
    from openpyxl import load_workbook

    workbook = load_workbook(io.BytesIO(exported.content), read_only=True)
    assert workbook.sheetnames == ["Inspections", "Checklist answers", "Additional data"]
    assert workbook["Inspections"].max_row == len(CHECKLISTS) + 1
    selected_id = client.get("/admin/inspections", headers=admin).json()[0]["id"]
    selected = client.get(f"/admin/inspections/export.xlsx?ids={selected_id}", headers=admin)
    selected_workbook = load_workbook(io.BytesIO(selected.content), read_only=True)
    assert selected_workbook["Inspections"].max_row == 2
    assert selected_workbook["Inspections"]["A2"].value == selected_id


def test_nothing_is_auto_answered_and_problems_need_remarks():
    from app.checklists import evaluate

    drainage = CHECKLISTS["drainage"]
    rows, errors = evaluate(drainage, {})
    assert rows == [] and len(errors) == 5
    answers = answer_all(drainage)
    answers["drainage-1-5"] = {"answer": "YES"}  # exposed to sunlight: a problem
    rows, errors = evaluate(drainage, answers)
    assert rows[-1]["failed"] and errors[0].startswith("Remark needed")
