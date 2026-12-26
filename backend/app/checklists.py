import json

from .config import CHECKLIST_DIR

CHECKLISTS = {
    c["id"]: c
    for c in (json.loads(p.read_text(encoding="utf-8")) for p in sorted(CHECKLIST_DIR.glob("*.json")))
}
ANSWERS = {"YES", "NO", "NA"}


def evaluate(checklist: dict, answers: dict) -> tuple[list[dict], list[str]]:
    """Return (result rows, errors). Nothing is ever answered automatically."""
    rows, errors, visible = [], [], {}
    for section in checklist["sections"]:
        for q in section["questions"]:
            cond = q.get("show_if")
            if cond and visible.get(cond["id"]) != cond["answer"]:
                continue
            given = answers.get(q["id"]) or {}
            answer = given.get("answer")
            label = f"{section['title']} {q['no']}: {q['text'][:60]}"
            if answer not in ANSWERS:
                errors.append(f"Not answered - {label}")
                continue
            visible[q["id"]] = answer
            failed = answer == q["problem_answer"]
            remark = str(given.get("remark") or "").strip()
            detail = str(given.get("detail") or "").strip()
            if failed and not remark:
                errors.append(f"Remark needed - {label}")
            need = q.get("detail")
            if need and answer != "NA" and need["on"] in (answer, "ANY") and not detail:
                errors.append(f"{need['label']} - {label}")
            rows.append({"id": q["id"], "section": section["title"], "section_no": section["no"],
                         "group": q.get("group", ""), "no": q["no"], "text": q["text"],
                         "answer": answer, "failed": failed, "remark": remark, "detail": detail})
    return rows, errors
