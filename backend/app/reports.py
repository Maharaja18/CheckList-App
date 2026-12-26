import io
from xml.sax.saxutils import escape

from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Image, Paragraph, SimpleDocTemplate, Spacer, Table, TableStyle

GREEN = colors.HexColor("#0f5132")


def build_pdf(checklist: dict, data: dict, photos: dict[str, bytes]) -> bytes:
    styles = getSampleStyleSheet()
    small = styles["BodyText"].clone("small", fontSize=8, leading=10)
    para = lambda t, s=small: Paragraph(escape(str(t)), s)

    def grid(rows, widths=None, header=True):
        table = Table([[para(c) for c in r] for r in rows], colWidths=widths, repeatRows=1 if header else 0)
        style = [("GRID", (0, 0), (-1, -1), 0.4, colors.grey), ("VALIGN", (0, 0), (-1, -1), "TOP")]
        if header:
            style.append(("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#d9e8e0")))
        table.setStyle(TableStyle(style))
        return table

    title = styles["Title"].clone("t", fontSize=13, textColor=GREEN)
    story = [para(checklist["title"], title), para(f"Form {checklist['form_code']}")]
    info = [[k.replace("_", " ").title(), v] for k, v in data["info"].items()]
    info += [["Inspection category", checklist["name"]], ["Engineer", data["employee"]]]
    rows = data["rows"]
    if checklist["sections"]:
        total = sum(len(s["questions"]) for s in checklist["sections"])
        info.append(["Completion", f"{len(rows)} of {len(rows)} applicable questions answered ({total} in form)"])
        info.append(["Observations", sum(r["failed"] for r in rows)])
    story += [grid(info, [45 * mm, 135 * mm], header=False), Spacer(1, 8)]

    current = None
    block = [["No", "Question", "Answer", "Remarks / value"]]
    for r in rows + [None]:
        key = (r["section_no"], r["section"]) if r else None
        if key != current:
            if len(block) > 1:
                story += [para(f"{current[0]} {current[1]}", styles["Heading4"]),
                          grid(block, [10 * mm, 100 * mm, 18 * mm, 52 * mm]), Spacer(1, 6)]
            current, block = key, block[:1]
        if r:
            answer = r["answer"] + (" (!)" if r["failed"] else "")
            text = f"{r['group']} {r['text']}".strip()
            block.append([r["no"], text, answer, " | ".join(x for x in (r["detail"], r["remark"]) if x)])

    if data["fields"]:
        story += [grid([[k, v] for k, v in data["fields"].items()], [80 * mm, 100 * mm], header=False), Spacer(1, 6)]
    for spec in checklist["tables"]:
        story.append(para(spec["title"], styles["Heading4"]))
        lines = data["tables"].get(spec["id"], [])
        if len(spec["columns"]) > 7:  # wide table: print one record per block
            for line in lines:
                story += [grid([[c, line.get(c, "")] for c in spec["columns"]], [90 * mm, 90 * mm], header=False),
                          Spacer(1, 4)]
        else:
            story.append(grid([spec["columns"]] + [[line.get(c, "") for c in spec["columns"]] for line in lines]))

    if data.get("remarks"):
        story += [para("Remarks", styles["Heading4"]), para(data["remarks"])]
    if checklist["notes"]:
        story += [Spacer(1, 6)] + [para(n) for n in checklist["notes"]]

    by_id = {r["id"]: r for r in rows}
    for name, content in photos.items():
        r = by_id[name.rsplit(".", 1)[0]]
        image = Image(io.BytesIO(content))
        scale = min(110 * mm / image.imageWidth, 80 * mm / image.imageHeight)
        image.drawWidth, image.drawHeight = image.imageWidth * scale, image.imageHeight * scale
        story += [Spacer(1, 8), para(f"Photo: {r['section']} {r['no']} - {r['text']}"), image]

    story += [Spacer(1, 30), grid([["Site Engineer signature", "Site-in-charge signature"], [" <br/> ", " "]],
                                  [90 * mm, 90 * mm])]
    out = io.BytesIO()
    SimpleDocTemplate(out, pagesize=A4, leftMargin=15 * mm, rightMargin=15 * mm).build(story)
    return out.getvalue()
