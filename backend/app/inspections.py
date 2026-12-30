import io
import json
import re
import uuid

from fastapi import APIRouter, Depends, File, Form, HTTPException, Response, UploadFile
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from PIL import Image

from .auth import admin_only, current_user
from .checklists import CHECKLISTS, evaluate
from .db import Inspection, User, get_db
from .reports import build_pdf
from .storage import storage

router = APIRouter()
MAX_PHOTO = 8 * 1024 * 1024


@router.get("/checklists")
def list_checklists(user: User = Depends(current_user)):
    return list(CHECKLISTS.values())


def clean(text: str) -> str:
    return re.sub(r"[^\w \-]", "_", str(text)).strip()[:60] or "none"


def read_photo(upload: UploadFile) -> bytes:
    content = upload.file.read(MAX_PHOTO + 1)
    if len(content) > MAX_PHOTO:
        raise HTTPException(413, "Photo is too large")
    try:
        Image.open(io.BytesIO(content)).verify()
    except Exception:
        raise HTTPException(400, "A photo file is not a valid image")
    return content


@router.post("/inspections")
def submit(payload: str = Form(...), photos: list[UploadFile] = File(default=[]),
           user: User = Depends(current_user), db=Depends(get_db)):
    try:
        body = json.loads(payload)
        iid = str(uuid.UUID(body["id"]))
        checklist = CHECKLISTS[body["checklist_id"]]
        info = {k: str(body["info"].get(k, "")).strip() for k in checklist["info_fields"]}
        rows, errors = evaluate(checklist, body.get("answers", {}))
        tables = body.get("tables", {})
        fields = {k: str(body.get("fields", {}).get(k, "")) for k in checklist["fields"]}
    except (KeyError, ValueError, TypeError, AttributeError):
        raise HTTPException(400, "Bad inspection data")

    existing = db.get(Inspection, iid)
    if existing:  # the phone retried after losing signal
        if existing.employee_id != user.id:
            raise HTTPException(409, "Duplicate inspection id")
        return {"id": iid}

    errors += [f"Fill in {k.replace('_', ' ')}" for k, v in info.items() if not v]
    if not checklist["sections"] and not any(tables.values()):
        errors.append("Add at least one record")
    if errors:
        raise HTTPException(422, errors)

    answered = {r["id"] for r in rows}
    pictures = {}
    for upload in photos:  # file name = question id
        qid = (upload.filename or "").rsplit(".", 1)[0]
        if qid in answered:
            pictures[f"{qid}.jpg"] = read_photo(upload)

    data = {"info": info, "rows": rows, "tables": tables, "fields": fields,
            "remarks": str(body.get("remarks", "")), "employee": user.name,
            "form_code": checklist["form_code"]}
    folder = f"{clean(info.get('project'))}/{clean(info.get('wall_no', 'general'))}/" \
             f"{clean(info.get('date'))}_{checklist['id']}_{iid[:8]}"
    pdf = build_pdf(checklist, data, pictures)
    try:
        files = {name: storage.save(folder, name, content, "image/jpeg") for name, content in pictures.items()}
        files["answers.json"] = storage.save(folder, "answers.json", json.dumps(data, indent=1).encode(),
                                             "application/json")
        files["report.pdf"] = storage.save(folder, "report.pdf", pdf, "application/pdf")
    except Exception as error:
        print("Storage error:", error)
        raise HTTPException(502, "Could not save to storage. Your answers are still on the phone.")

    db.add(Inspection(id=iid, checklist_id=checklist["id"], checklist_name=checklist["name"],
                      employee_id=user.id, employee_name=user.name, project=info.get("project", ""),
                      failed=sum(r["failed"] for r in rows), data=data, folder=folder, files=files))
    db.commit()
    return {"id": iid}


def summary(i: Inspection) -> dict:
    return {"id": i.id, "checklist": i.checklist_name, "project": i.project, "employee": i.employee_name,
            "failed": i.failed, "date": i.data["info"].get("date"), "created_at": i.created_at.isoformat()}


@router.get("/admin/inspections")
def all_inspections(user: User = Depends(admin_only), db=Depends(get_db)):
    return [summary(i) for i in db.query(Inspection).order_by(Inspection.created_at.desc())]


@router.get("/admin/inspections/export.xlsx")
def export_inspections(ids: str | None = None, user: User = Depends(admin_only), db=Depends(get_db)):
    requested_ids = list(dict.fromkeys(value for value in (ids or "").split(",") if value))
    query = db.query(Inspection).order_by(Inspection.created_at.desc())
    if ids is not None:
        if not requested_ids:
            raise HTTPException(400, "Select at least one inspection to export")
        query = query.filter(Inspection.id.in_(requested_ids))
    inspections = query.all()
    if requested_ids and len(inspections) != len(requested_ids):
        raise HTTPException(404, "One or more selected inspections were not found")

    workbook = Workbook()
    summary_sheet = workbook.active
    summary_sheet.title = "Inspections"
    answer_sheet = workbook.create_sheet("Checklist answers")
    additional_sheet = workbook.create_sheet("Additional data")
    summary_headers = [
        "Inspection ID", "Date", "Project", "Checklist", "Staff member",
        "Failed items", "Submitted at", "General remarks",
    ]
    answer_headers = [
        "Inspection ID", "Date", "Project", "Staff member", "Section",
        "Question number", "Question", "Answer", "Detail", "Remark", "Observation",
    ]
    additional_headers = [
        "Inspection ID", "Date", "Project", "Staff member", "Group",
        "Record", "Field", "Value",
    ]

    def prepare_sheet(sheet, headers):
        sheet.append(headers)
        sheet.freeze_panes = "A2"
        sheet.sheet_view.showGridLines = False
        sheet.auto_filter.ref = f"A1:{chr(64 + len(headers))}1"
        for cell in sheet[1]:
            cell.fill = PatternFill("solid", fgColor="0F3D3E")
            cell.font = Font(color="FFFFFF", bold=True)
            cell.alignment = Alignment(vertical="center")
        sheet.row_dimensions[1].height = 24

    def append_safe(sheet, values):
        sheet.append(values)
        for cell in sheet[sheet.max_row]:
            if isinstance(cell.value, str):
                cell.data_type = "s"
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            if cell.row % 2 == 0:
                cell.fill = PatternFill("solid", fgColor="F4F0E9")

    prepare_sheet(summary_sheet, summary_headers)
    prepare_sheet(answer_sheet, answer_headers)
    prepare_sheet(additional_sheet, additional_headers)
    for item in inspections:
        data = item.data or {}
        info = data.get("info", {})
        date = info.get("date", "")
        append_safe(summary_sheet, [
            item.id, date, item.project, item.checklist_name, item.employee_name,
            item.failed, item.created_at.isoformat(), data.get("remarks", ""),
        ])
        for row in data.get("rows", []):
            append_safe(answer_sheet, [
                item.id, date, item.project, item.employee_name, row.get("section", ""),
                row.get("no", ""), row.get("text", ""), row.get("answer", ""),
                row.get("detail", ""), row.get("remark", ""),
                "Yes" if row.get("failed") else "No",
            ])
        for field, value in data.get("fields", {}).items():
            append_safe(additional_sheet, [
                item.id, date, item.project, item.employee_name, "Inspection field",
                "", field, value,
            ])
        for table_name, records in data.get("tables", {}).items():
            for record_number, record in enumerate(records, start=1):
                for field, value in record.items():
                    append_safe(additional_sheet, [
                        item.id, date, item.project, item.employee_name, table_name,
                        record_number, field, value,
                    ])

    widths = {
        "Inspections": [38, 14, 24, 28, 22, 14, 28, 48],
        "Checklist answers": [38, 14, 24, 22, 26, 18, 60, 16, 36, 48, 16],
        "Additional data": [38, 14, 24, 22, 28, 12, 32, 48],
    }
    for sheet in workbook.worksheets:
        for index, width in enumerate(widths[sheet.title], start=1):
            sheet.column_dimensions[chr(64 + index)].width = width

    output = io.BytesIO()
    workbook.save(output)
    return Response(
        output.getvalue(),
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": 'attachment; filename="site-inspections.xlsx"'},
    )


@router.get("/admin/inspections/{iid}")
def one_inspection(iid: str, user: User = Depends(admin_only), db=Depends(get_db)):
    item = db.get(Inspection, iid)
    if not item:
        raise HTTPException(404, "Not found")
    return {**summary(item), "data": item.data, "files": list(item.files)}


@router.get("/admin/inspections/{iid}/files/{name}")
def one_file(iid: str, name: str, user: User = Depends(admin_only), db=Depends(get_db)):
    item = db.get(Inspection, iid)
    if not item or name not in item.files:
        raise HTTPException(404, "Not found")
    mime = {"pdf": "application/pdf", "jpg": "image/jpeg"}.get(name.rsplit(".", 1)[-1], "application/json")
    return Response(storage.read(item.files[name]), media_type=mime)
