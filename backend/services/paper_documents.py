from datetime import date
import json

from backend.services.extraction import intersection
from backend.services.visual_questions import KINDS

SCHEMA = """
CREATE TABLE IF NOT EXISTS paper_documents (
    id TEXT PRIMARY KEY, classroom TEXT NOT NULL REFERENCES classrooms(name),
    source TEXT NOT NULL CHECK (source IN ('homework', 'exam')),
    title TEXT NOT NULL, occurred_on TEXT NOT NULL,
    photo BLOB NOT NULL, photo_mime TEXT NOT NULL, questions TEXT NOT NULL,
    example INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS paper_submissions (
    document_id TEXT NOT NULL REFERENCES paper_documents(id),
    student_id INTEGER NOT NULL REFERENCES students(id),
    record_id TEXT NOT NULL UNIQUE REFERENCES records(id) ON DELETE CASCADE,
    PRIMARY KEY (document_id, student_id)
);
CREATE TABLE IF NOT EXISTS paper_template_pages (
    document_id TEXT NOT NULL REFERENCES paper_documents(id) ON DELETE CASCADE,
    page INTEGER NOT NULL CHECK (page > 1), photo BLOB NOT NULL, photo_mime TEXT NOT NULL,
    PRIMARY KEY (document_id, page)
);
CREATE TABLE IF NOT EXISTS paper_record_pages (
    record_id TEXT NOT NULL REFERENCES records(id) ON DELETE CASCADE,
    page INTEGER NOT NULL CHECK (page > 1), photo BLOB NOT NULL, photo_mime TEXT NOT NULL,
    PRIMARY KEY (record_id, page)
);
"""


def get(db, document_id):
    row = db.execute("""
        SELECT id, classroom, source, title, occurred_on, questions, example
        FROM paper_documents WHERE id = ?
    """, (document_id,)).fetchone()
    if not row:
        raise ValueError("找不到该作业或考试文档。")
    result = dict(row)
    result["questions"] = json.loads(result["questions"])
    result["page_count"] = 1 + db.execute("SELECT count(*) FROM paper_template_pages WHERE document_id = ?",
                                          (document_id,)).fetchone()[0]
    return result


def choose_items(items, document, pages=None):
    questions = {row["id"]: row for row in document["questions"]}
    matched = []
    seen = set()
    for item in items:
        question_id = item.get("template_question_id")
        if not isinstance(question_id, str) or question_id not in questions:
            raise ValueError("请为每道确认的错题选择空白卷上的对应原题。")
        question = questions[question_id]
        if pages is not None:
            page = item.get("photo_page")
            if type(page) is not int or not 1 <= page <= len(pages) or pages[page - 1] != question.get("page", 1):
                raise ValueError("确认的错题必须属于该批改照片对应的空白卷页面。")
        if question_id in seen:
            continue
        seen.add(question_id)
        description = question.get("visual_description", "") or "\n".join(
            f"{part['label']} {part['content']}" for part in question.get("parts", []) if part.get("content"))
        matched.append({
            **item, "number": question["number"], "text": question["text"], "topic": question["topic"],
            "options": question["options"], "template_question_id": question_id,
            "section": question.get("section", ""), "visual_type": question.get("visual_type", "text"),
            "number_end": question.get("number_end", ""),
            "visual_description": description,
        })
    return matched


def create(db, document_id, payload, photo, mime, field, read_box, extra_pages=()):
    title = field(payload.get("title", ""), 120)
    classroom, source = payload.get("classroom"), payload.get("source")
    if not title or not classroom or not db.execute("SELECT 1 FROM classrooms WHERE name = ?", (classroom,)).fetchone():
        raise ValueError("请填写文档名称并选择有效的班级。")
    if source not in ("homework", "exam"):
        raise ValueError("请选择作业或考试。")
    try:
        occurred_on = date.fromisoformat(payload.get("occurred_on")).isoformat()
    except (ValueError, TypeError):
        raise ValueError("请选择有效的作业或考试日期。")
    raw = payload.get("questions")
    if not isinstance(raw, list) or not 1 <= len(raw) <= 100:
        raise ValueError("请确认 1 至 100 道空白卷原题。")
    questions = []
    identities = set()
    for index, row in enumerate(raw, 1):
        label = field(row.get("number", ""), 20)
        stem = field(row.get("text", ""), 900)
        topic = field(row.get("topic", ""), 80)
        options = row.get("options", [])
        if not label or not stem or not topic:
            raise ValueError(f"请补全空白卷列表第 {index} 行的题号、题干和知识点。")
        if not isinstance(options, list) or len(options) > 12:
            raise ValueError("一道题最多填写 12 个选项。")
        box = read_box(row.get("box"))
        page = row.get("page", 1)
        if type(page) is not int or not 1 <= page <= 1 + len(extra_pages):
            raise ValueError(f"第 {index} 行原题所在照片有误。")
        if box is not None and (box["w"] <= 0 or box["h"] <= 0):
            raise ValueError("空白卷题框大小有误。")
        kind = row.get("visual_type") or "text"
        if kind not in KINDS:
            raise ValueError("请选择有效的题型。")
        section = field(row.get("section", ""), 16)
        number_end = field(row.get("number_end", ""), 3)
        if number_end and not (label.isdecimal() and number_end.isdecimal() and int(label) < int(number_end)):
            raise ValueError(f"请核对第 {index} 行的并排题号范围。")
        identity = (page, section, label)
        if identity in identities:
            raise ValueError(f"第 {page} 页的题号 {section + '-' if section else ''}{label} 重复，请核对板块和题号。")
        identities.add(identity)
        if box and any(q["page"] == page and q["box"] and intersection(box, q["box"]) > .0015
                       for q in questions):
            raise ValueError(f"第 {page} 页第 {label} 题的整题框与前一道题重叠，请重新框选。")
        questions.append({"id": f"q{index}", "number": label, "text": stem, "topic": topic, "box": box, "page": page,
                          **({"number_end": number_end} if number_end else {}),
                          "section": section, "anchor_box": read_box(row.get("anchor_box")),
                          "visual_type": kind, "visual_description": field(row.get("visual_description", ""), 1200),
                          "options": [{"label": field(item.get("label", ""), 20), "text": field(item.get("text", ""), 500)}
                                      for item in options]})
    with db:
        inserted = db.execute("""
            INSERT INTO paper_documents VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO NOTHING
        """, (document_id, classroom, source, title, occurred_on, photo, mime,
              json.dumps(questions, ensure_ascii=False), int(payload.get("example") is True)))
        if inserted.rowcount:
            db.executemany("INSERT INTO paper_template_pages VALUES (?, ?, ?, ?)",
                           [(document_id, page, data, kind) for page, (data, kind) in enumerate(extra_pages, 2)])
    return {"id": document_id}


def summarize(db, records):
    by_record = {record["id"]: record for record in records}
    submissions = {}
    for entry in db.execute("SELECT document_id, student_id, record_id FROM paper_submissions"):
        record = by_record.get(entry["record_id"])
        if record:
            submissions.setdefault(entry["document_id"], []).append(record)
            record["document_id"] = entry["document_id"]
    documents = []
    page_counts = dict(db.execute("SELECT document_id, count(*) FROM paper_template_pages GROUP BY document_id"))
    for row in db.execute("""
        SELECT id, classroom, source, title, occurred_on, questions, example
        FROM paper_documents ORDER BY occurred_on DESC, rowid DESC
    """):
        document = dict(row)
        document["page_count"] = 1 + page_counts.get(document["id"], 0)
        records_for_paper = submissions.get(document["id"], [])
        references = {}
        for record in records_for_paper:
            for item in record["items"]:
                qid = item["template_question_id"]
                references.setdefault(qid, []).append(record["student_id"])
        document["questions"] = json.loads(document["questions"])
        for question in document["questions"]:
            question["student_ids"] = references.get(question["id"], [])
        document["submitted"] = [
            {"record_id": record["id"], "student_id": record["student_id"], "wrong_count": len(record["items"])}
            for record in records_for_paper
        ]
        documents.append(document)
    return documents
