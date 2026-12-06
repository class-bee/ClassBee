import argparse
import base64
from contextlib import closing
from datetime import datetime, timedelta
import errno
import hashlib
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import mimetypes
import os
from pathlib import Path
import re
import shutil
import sqlite3
import subprocess
import sys
import tempfile
from threading import Thread
from urllib.request import urlopen
from urllib.parse import urlsplit
from uuid import UUID
import webbrowser

from backend.services.record_fields import SUBJECTS, extract_tags, record_details
from backend.services import delivery_demo
from backend.services import diagnosis
from backend.services import paper_documents
from backend.services import paper_identity
from backend.services.template_matching import match_to_template, matching_page
from backend.services.visual_questions import describe_sequences
from backend.ai import client as vision
from backend.ai import settings as model_settings
from backend.services.extraction import candidates, crop_region, heading_probe, make_hints, merge_visual, supplement_headings
from learning import SOURCES, TOPICS, rule_report, summarize
from roster import import_student, normalize_existing_numbers, parse_roster, template

ROOT = Path(__file__).resolve().parent
STATIC = ROOT / "static"
RUNTIME = ROOT / ".local"
HELPER = RUNTIME / "scan"
SCAN_SOURCE = ROOT / "native" / "Scan.swift"
DEFAULT_DATABASE = RUNTIME / "classroom.sqlite3"
DATABASE = DEFAULT_DATABASE
DEFAULT_PORT = 8765
MAX_IMAGE = 10_000_000
MAX_PAPER_PAGES = 12
MAX_PAPER_BYTES = 48_000_000
scanner_build = None


def scanner_ready():
    return os.access(HELPER, os.X_OK)


def build_scanner(compiler):
    try:
        with tempfile.TemporaryDirectory(prefix="scan-build-", dir=RUNTIME) as work:
            output = Path(work) / "scan"
            with (RUNTIME / "scan-build.log").open("wb") as log:
                subprocess.run(
                    [compiler, "-module-cache-path", str(RUNTIME / "swift-cache"),
                     str(SCAN_SOURCE), "-o", str(output)],
                    stdout=log, stderr=subprocess.STDOUT, timeout=180, check=True,
                )
            output.replace(HELPER)
        print("本机试卷识别已就绪。", flush=True)
    except (OSError, subprocess.SubprocessError):
        print("本机识别未能启动，仍可手动框选。详见 .local/scan-build.log。", file=sys.stderr, flush=True)


def prepare_scanner():
    global scanner_build
    if scanner_ready() and HELPER.stat().st_mtime >= SCAN_SOURCE.stat().st_mtime:
        return
    compiler = shutil.which("swiftc") if sys.platform == "darwin" else None
    if compiler:
        RUNTIME.mkdir(parents=True, exist_ok=True)
        print("正在后台准备本机试卷识别，工作台现在可以使用。", flush=True)
        scanner_build = Thread(target=build_scanner, args=(compiler,), daemon=True)
        scanner_build.start()


def launch_id():
    return hashlib.sha256(os.fsencode(DATABASE.resolve())).hexdigest()


def local_url(port):
    return f"http://127.0.0.1:{port}"


def is_running_here(port):
    try:
        with urlopen(local_url(port) + "/api/launch", timeout=1) as response:
            return json.load(response).get("instance") == launch_id()
    except (OSError, ValueError, AttributeError):
        return False


def last_port(port_file):
    try:
        port = int(port_file.read_text())
        return port if 1 <= port <= 65535 else None
    except (OSError, ValueError):
        return None


def remember_launch(port, port_file):
    try:
        port_file.write_text(str(port))
        if DATABASE.resolve() == DEFAULT_DATABASE.resolve():
            # The local HTML report reads the port assigned by this launcher.
            (RUNTIME / "demo-endpoint.js").write_text(f"window.banxueDemoPort = {port};\n", encoding="ascii")
    except OSError:
        pass


def bind_server(port, port_file):
    automatic = port is None
    if automatic:
        previous = last_port(port_file)
        if previous and previous != DEFAULT_PORT and is_running_here(previous):
            return None, previous
        port = DEFAULT_PORT
    try:
        return ThreadingHTTPServer(("127.0.0.1", port), Handler), port
    except OSError as error:
        if error.errno != errno.EADDRINUSE:
            raise
        if is_running_here(port):
            return None, port
        if not automatic:
            raise
    server = ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    print(f"端口 {port} 已被占用，已自动切换到端口 {server.server_port}。", flush=True)
    return server, server.server_port


def open_browser(url):
    if sys.platform == "darwin":
        subprocess.Popen(["/usr/bin/open", url])
    else:
        Thread(target=webbrowser.open, args=(url,), daemon=True).start()


def database():
    db = sqlite3.connect(DATABASE, timeout=10)
    db.row_factory = sqlite3.Row
    db.execute("PRAGMA foreign_keys = ON")
    return db


def init_database():
    DATABASE.parent.mkdir(parents=True, exist_ok=True)
    with closing(database()) as db, db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS classrooms (
                name TEXT PRIMARY KEY, demo INTEGER NOT NULL DEFAULT 0
            );
            CREATE TABLE IF NOT EXISTS students (
                id INTEGER PRIMARY KEY, name TEXT NOT NULL, number TEXT NOT NULL,
                classroom TEXT NOT NULL REFERENCES classrooms(name), legacy_number TEXT, UNIQUE(classroom, number)
            );
            CREATE TABLE IF NOT EXISTS records (
                id TEXT PRIMARY KEY, student_id INTEGER NOT NULL REFERENCES students(id),
                source TEXT NOT NULL, title TEXT NOT NULL, note TEXT NOT NULL, date TEXT NOT NULL,
                items TEXT NOT NULL, photo BLOB, photo_mime TEXT, details TEXT NOT NULL DEFAULT '{}'
            );
            CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY);
            CREATE TABLE IF NOT EXISTS diagnosis_reports (
                record_id TEXT PRIMARY KEY REFERENCES records(id) ON DELETE CASCADE, payload TEXT NOT NULL
            );
        """ + paper_documents.SCHEMA + delivery_demo.SCHEMA)
        db.execute("BEGIN IMMEDIATE")
        if not db.execute("SELECT 1 FROM settings WHERE key = 'seed'").fetchone():
            seed_demo(db)
        if not db.execute("SELECT 1 FROM settings WHERE key = 'milestone-1'").fetchone():
            upgrade_records(db)
            db.execute("INSERT INTO settings VALUES ('milestone-1')")


def seed_demo(db):
    classroom = "五年级二班（演示）"
    db.execute("INSERT INTO classrooms VALUES (?, 1)", (classroom,))
    names = ("林小宇", "陈思琪", "周子轩", "李若溪", "张一鸣", "许安然", "郑可欣", "吴晨阳")
    student_ids = [
        db.execute("INSERT INTO students(name, number, classroom) VALUES (?, ?, ?)",
                   (name, str(idx), classroom)).lastrowid
        for idx, name in enumerate(names, start=1)
    ]
    history = [
        (0, "homework", "数量关系专项练习", "列式前可以请他先画出两个量。", ["应用题数量关系", "乘除法的选择"]),
        (1, "exam", "第六单元随堂测验", "", ["应用题数量关系", "两步应用题"]),
        (2, "homework", "混合运算练习", "", ["整数混合运算"]),
        (0, "exam", "第六单元随堂测验", "把「比……多」写成了减法。", ["应用题数量关系"]),
        (3, "exam", "第六单元随堂测验", "", ["应用题数量关系", "长方形周长"]),
        (4, "homework", "周末应用题", "", ["应用题数量关系", "两步应用题"]),
        (5, "classroom", "数学课举手讲题", "能独立画线段图，并说出已知量和未知量。", []),
        (6, "homework", "分数大小比较练习", "", ["分数大小比较"]),
        (7, "student", "近期学习观察", "连续两次能按时订正作业。", []),
        (2, "exam", "计算随堂测验", "", ["整数混合运算"]),
        (1, "homework", "课后练习", "", ["两步应用题"]),
    ]
    for idx, (student, source, title, note, topics) in enumerate(history, start=1):
        items = [{"number": str(num), "topic": topic, "text": "", "box": None}
                 for num, topic in enumerate(topics, start=1)]
        when = datetime.now().astimezone() - timedelta(days=1 + (idx - 1) // 2, minutes=idx)
        db.execute("INSERT INTO records(id, student_id, source, title, note, date, items) VALUES (?, ?, ?, ?, ?, ?, ?)",
                   (f"demo-{idx}", student_ids[student], source, title, note,
                    when.isoformat(timespec="seconds"), json.dumps(items, ensure_ascii=False)))
    db.execute("INSERT INTO settings VALUES ('seed')")


def upgrade_records(db):
    student_columns = {row["name"] for row in db.execute("PRAGMA table_info(students)")}
    record_columns = {row["name"] for row in db.execute("PRAGMA table_info(records)")}
    if "legacy_number" not in student_columns:
        db.execute("ALTER TABLE students ADD COLUMN legacy_number TEXT")
    if "details" not in record_columns:
        db.execute("ALTER TABLE records ADD COLUMN details TEXT NOT NULL DEFAULT '{}'")
    normalize_existing_numbers(db)
    classroom = "五年级二班（演示）"
    for number in range(9, 51):
        db.execute("INSERT INTO students(name, number, classroom) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
                   (f"演示学生{number:02}", str(number), classroom))
    db.execute("UPDATE records SET title = '家庭情况', note = '', details = ? WHERE id = 'demo-9'",
               (json.dumps({"family_tags": ["父母外出务工"]}, ensure_ascii=False),))
    lesson = db.execute("SELECT date FROM records WHERE id = 'demo-7'").fetchone()
    if lesson:
        db.execute("UPDATE records SET details = ? WHERE id = 'demo-7'",
                   (json.dumps({"occurred_on": lesson["date"][:10], "subject": "数学", "teacher_name": "演示老师"},
                               ensure_ascii=False),))


def state(db):
    classes = [dict(row) for row in db.execute("SELECT * FROM classrooms ORDER BY demo DESC, name")]
    roster = [dict(row) for row in db.execute("""
        SELECT id, name, number, classroom, legacy_number IS NOT NULL AS number_updated
        FROM students
        ORDER BY CASE WHEN number GLOB '[1-9]*' AND number NOT GLOB '*[^0-9]*' THEN 0 ELSE 1 END,
                 length(number), number, id
    """)]
    records = [dict(row) for row in db.execute("""
        SELECT id, student_id, source, title, note, date, items, details, photo IS NOT NULL AS has_photo
        FROM records ORDER BY date DESC, rowid DESC
    """)]
    by_student = {}
    for record in records:
        record["items"] = json.loads(record["items"])
        record["details"] = json.loads(record["details"])
        if record["source"] in ("homework", "exam"):
            by_student.setdefault(record["student_id"], []).append(record)
    for student in roster:
        student["ranks"] = summarize(by_student.get(student["id"], []), 1)
    for room in classes:
        students = [student for student in roster if student["classroom"] == room["name"]]
        room["ranks"] = summarize([r for s in students for r in by_student.get(s["id"], [])], len(students))
    model = model_settings.selected_model()
    return {"classes": classes, "students": roster, "records": records,
            "documents": paper_documents.summarize(db, records),
            "delivery_demo": delivery_demo.preview(db),
            "sources": SOURCES, "subjects": SUBJECTS, "topics": list(TOPICS), "ocr": scanner_ready(),
            "vision_available": bool(model and model.vision),
            "model_api": {"provider": model.provider, "label": model.label, "model": model.model, "host": model.host} if model else None}


def read_base64(value, maximum):
    if not isinstance(value, str) or len(value) > (maximum * 4 // 3) + 8:
        raise ValueError("文件过大，请使用更小的文件。")
    try:
        data = base64.b64decode(value, validate=True)
    except ValueError:
        raise ValueError("文件内容无法读取。")
    if not data or len(data) > maximum:
        raise ValueError("文件内容为空或超出大小限制。")
    return data


def image_type(data):
    if data.startswith(b"\x89PNG\r\n\x1a\n"):
        return "image/png"
    if data.startswith(b"\xff\xd8\xff"):
        return "image/jpeg"
    if data.startswith(b"RIFF") and data[8:12] == b"WEBP":
        return "image/webp"
    if len(data) >= 16 and data[4:8] == b"ftyp" and data[8:12] in (
        b"heic", b"heix", b"hevc", b"hevx", b"mif1", b"msf1", b"avif"
    ):
        return "image/avif" if data[8:12] == b"avif" else "image/heic"
    raise ValueError("请选择 JPG、PNG、WEBP、AVIF 或 HEIC 试卷照片。")


def read_paper_photos(photos):
    if not isinstance(photos, list) or not 1 <= len(photos) <= MAX_PAPER_PAGES:
        raise ValueError("每份试卷可上传 1 至 12 张照片。")
    if sum(len(photo) for photo in photos if isinstance(photo, str)) > MAX_PAPER_BYTES * 4 // 3 + 4 * len(photos):
        raise ValueError("整份试卷的压缩后图片不能超过 48 MB。")
    images = [read_base64(photo, MAX_IMAGE) for photo in photos]
    if sum(map(len, images)) > MAX_PAPER_BYTES:
        raise ValueError("整份试卷的压缩后图片不能超过 48 MB。")
    return [(image, image_type(image)) for image in images]


def recognize(data, mime, use_vision=False, vision_target=None, document=None, template=False, original_page=None,
              identity_roster=None):
    if original_page is not None and (not document or type(original_page) is not int
                                      or not 1 <= original_page <= document.get("page_count", 1)):
        raise ValueError("请选择此文档内的空白卷页。")
    selected = original_page or (1 if document and document.get("page_count", 1) == 1 else None)
    identity = {} if identity_roster is None else {"identity": paper_identity.identify([], identity_roster)}
    if not scanner_ready():
        if scanner_build and scanner_build.is_alive():
            return {**identity, "rows": [], "retry": True, "template_page": selected,
                    "message": "正在后台准备本机识别。照片已载入，可先填写记录，稍后点「重新识别」。"}
        return {**identity, "rows": [], "template_page": selected,
                "message": "本机 OCR 尚未启用。可以在原图上手动框选错题。"}
    with tempfile.TemporaryDirectory() as tmp:
        input_file = Path(tmp) / ("paper" + mimetypes.guess_extension(mime, strict=False)
                                 if mimetypes.guess_extension(mime, strict=False) else "paper.heic")
        output_file = Path(tmp) / "normalized.png"
        input_file.write_bytes(data)
        mode = "local"
        try:
            run = subprocess.run([str(HELPER), "scan", str(input_file), str(output_file)],
                                 capture_output=True, check=True, timeout=35)
            scan = json.loads(run.stdout)
            if identity_roster is not None:
                identity["identity"] = paper_identity.identify(scan["lines"], identity_roster)
            probe = heading_probe(scan)
            if probe:
                try:
                    extra = subprocess.run([str(HELPER), "headings", str(output_file)], check=True, text=True,
                                           input=json.dumps(probe), capture_output=True, timeout=12)
                    supplement_headings(scan, json.loads(extra.stdout))
                except (subprocess.SubprocessError, ValueError, OSError):
                    pass
            rows = candidates(scan)
        except (subprocess.SubprocessError, ValueError, OSError):
            rows = []
            message = "自动识别未完成，请上传更清晰的照片，或手动框选错题。"
        else:
            message = "已按题号和版面切题。请核对疑似批改标记、题干和学生作答。" if rows else "未找到题号。请在原图上手动框选错题。"
            if use_vision and not template:
                config = model_settings.selected_model()
                if not config or not config.vision:
                    message = "视觉模型尚未配置，已保留本机识别结果。"
                elif vision_target is not None and vision_target != [config.provider, config.host, config.model]:
                    message = "视觉接口配置有变化，请刷新后重新确认。已保留本机识别结果。"
                else:
                    review_file = Path(tmp) / "question-area.jpg"
                    crop = crop_region(rows)
                    try:
                        subprocess.run([str(HELPER), "crop", str(output_file), str(review_file)],
                                       input=json.dumps(crop), text=True, capture_output=True, check=True, timeout=12)
                        result = vision.extract(review_file.read_bytes(), make_hints(rows, crop), config)
                        rows = merge_visual(rows, result, crop)
                        mode = "hybrid"
                        message = f"{config.label} 视觉复核已完成。请核对新增错题、题干和作答。"
                    except (subprocess.SubprocessError, OSError, vision.VisionError):
                        message = "视觉复核暂未完成，已保留本机识别结果，稍后可重试。"
        if template and rows:
            rows = [row for row in rows if row["number"]]
            cells = [cell for row in rows for sequence in row.get("sequences", [])
                     for cell in sequence if cell["value"] == "?"][:100]
            if cells:
                try:
                    scan_cells = subprocess.run([str(HELPER), "cells", str(output_file)], text=True, check=True,
                                                input=json.dumps([cell["box"] for cell in cells]),
                                                capture_output=True, timeout=25)
                    for cell, value in zip(cells, json.loads(scan_cells.stdout)):
                        if isinstance(value, str) and re.fullmatch(r"[0-9]{1,3}", value):
                            cell["value"] = value
                except (subprocess.SubprocessError, ValueError, OSError):
                    pass
            for row in rows:
                describe_sequences(row)
            message = f"已提取 {len(rows)} 道空白卷题目。请逐题核对整题范围和知识点。"
            if any(row.get("boundary_review") for row in rows):
                message += "发现题号不连续，请重点核对已标注的题框。"
            if any(row.get("whitespace_review") for row in rows):
                message += "有题框边界靠近插图，请对照原图核对。"
        if document and rows:
            selected = selected or matching_page(document, rows)
            originals = [q for q in document["questions"] if q.get("page", 1) == selected]
            rows, calibrated = match_to_template(originals, rows)
            if not selected:
                message = "未能确定对应的空白卷页，请手动选页，然后核对错题标记。"
            elif not calibrated:
                message = "未能可靠对齐这张批改卷，请核对拍摄方向和空白卷版本，也可手动关联原题。"
            elif rows:
                prefix = "视觉复核后，" if mode == "hybrid" else ""
                message = f"{prefix}已按批改位置反查空白卷。请核对已选原题和待关联标记。"
            else:
                message = "已对齐空白卷，未找到疑似错题标记。可补题，或确认无错题后归档。"
        normalized = output_file.read_bytes() if output_file.exists() else b""
        result = {**identity, "rows": rows, "message": message, "mode": mode}
        for row in rows:
            row.pop("sequences", None)
        if document:
            result["template_page"] = selected
        if normalized and len(normalized) <= MAX_IMAGE:
            result |= {"photo": base64.b64encode(normalized).decode(), "mime": "image/png"}
        return result


def field(value, maximum):
    if not isinstance(value, str) or len(value) > maximum:
        raise ValueError(f"字段长度不能超过 {maximum} 字。")
    return value.strip()


def read_box(box):
    if box is None:
        return None
    if (not isinstance(box, dict) or any(type(box.get(k)) not in (int, float)
       or not 0 <= box[k] <= 1 for k in ("x", "y", "w", "h")) or
       box["x"] + box["w"] > 1.01 or box["y"] + box["h"] > 1.01):
        raise ValueError("试卷定位超出图片范围，尝试重新框选。")
    return {k: box[k] for k in ("x", "y", "w", "h")}


def crop_photo(photo, area):
    if not area or not area["w"] or not area["h"]:
        raise ValueError("请先框选这道原题。")
    if not scanner_ready():
        raise ValueError("本机试卷工具仍在准备，请稍后重试。")
    try:
        with tempfile.TemporaryDirectory() as work:
            original, clip = Path(work) / "page", Path(work) / "question.jpg"
            original.write_bytes(photo)
            subprocess.run([str(HELPER), "crop", str(original), str(clip)], check=True, capture_output=True,
                           input=json.dumps(area), text=True, timeout=12)
            return clip.read_bytes()
    except (subprocess.SubprocessError, OSError) as error:
        raise ValueError("截图无法裁剪，请核对框选位置和图片。") from error


def inspect_figure(payload):
    config = model_settings.selected_model()
    if not config or not config.vision or payload.get("target") != [config.provider, config.host, config.model]:
        raise ValueError("请选择支持图片的接口，并重新确认发送。")
    area = read_box(payload.get("box"))
    stem = field(payload.get("stem", ""), 900)
    photo = read_base64(payload["photo"], MAX_IMAGE)
    image_type(photo)
    raw = vision.question_figure(config, stem, crop_photo(photo, area))
    return {"visual_type": raw["kind"], "topic": raw["topic"].strip()[:80],
            "visual_description": raw["description"].strip()[:1200]}


def template_topics(payload):
    config = model_settings.selected_model()
    if not config or payload.get("target") != [config.provider, config.host, config.model]:
        raise ValueError("模型设置有变动，请重新确认发送。")
    rows = payload.get("questions")
    if not isinstance(rows, list) or not 1 <= len(rows) <= 100:
        raise ValueError("请选择 1 至 100 道需要补全知识点的题目。")
    questions = []
    used = set()
    for row in rows:
        index = row["row"]
        options = row.get("options", [])
        if type(index) is not int or not 0 <= index < 100 or index in used:
            raise ValueError("需要补全的原题编号有误。")
        if not isinstance(options, list) or len(options) > 12:
            raise ValueError("每题最多填写 12 个选项。")
        used.add(index)
        questions.append({"row": index, "text": field(row["text"], 900),
                          "options": [{"label": field(o["label"], 20), "text": field(o["text"], 500)} for o in options]})
    return vision.template_topics(config, questions)


def archive(db, payload):
    record_id = str(UUID(payload.get("id", "")))
    if db.execute("SELECT 1 FROM records WHERE id = ?", (record_id,)).fetchone():
        return {"id": record_id}
    source = payload.get("source")
    student = payload.get("student_id")
    learner = db.execute("SELECT classroom FROM students WHERE id = ?", (student,)).fetchone() if type(student) is int else None
    if source not in SOURCES or not learner:
        raise ValueError("请选择记录场景和学生。")
    doc_id = payload.get("document_id")
    document = paper_documents.get(db, field(doc_id, 80)) if doc_id else None
    if document and (document["source"] != source or document["classroom"] != learner["classroom"]):
        raise ValueError("该学生或记录场景与文档不一致。")
    details = record_details(source, payload)
    images = read_paper_photos(payload["photos"]) if "photos" in payload else []
    original_pages = payload.get("template_pages")
    if images:
        if not document or not isinstance(original_pages, list) or len(original_pages) != len(images) or any(
                type(page) is not int or not 1 <= page <= document["page_count"] for page in original_pages):
            raise ValueError("请为每张批改卷照片确认对应的空白卷页。")
        details["paper_pages"] = original_pages
    elif document and document["page_count"] > 1:
        raise ValueError("请逐张确认批改照片对应的空白卷页。")
    title = field(payload.get("title", ""), 120)
    note = field(payload.get("note", ""), 1600)
    raw_items = payload.get("items", [])
    if not isinstance(raw_items, list) or len(raw_items) > 40:
        raise ValueError("一条记录最多包含 40 道错题。")
    if document:
        raw_items = paper_documents.choose_items(raw_items, document, original_pages if images else None)
        title = document["title"]
        if not raw_items and payload.get("confirmed_no_errors") is not True:
            raise ValueError("请确认错题，或勾选这份试卷无错题后归档。")
    items = []
    for item in raw_items:
        if item.get("status") == "unmatched" and not (item.get("number") or item.get("text")):
            raise ValueError("请先给待关联的批改标记补充题号或题干。")
        topic = field(item.get("topic", ""), 80)
        if not topic:
            raise ValueError("请补充每道已选错题的知识点。")
        options = item.get("options", [])
        marks = item.get("marks", [])
        if not isinstance(options, list) or len(options) > 12 or not isinstance(marks, list) or len(marks) > 30:
            raise ValueError("单题包含过多选项或批改标记。")
        items.append({"number": field(item.get("number", ""), 20),
                      **({"template_question_id": item["template_question_id"]} if document else {}),
                      **({key: item[key] for key in ("section", "number_end", "visual_type", "visual_description")}
                         if document else {}),
                      **({"photo_page": item["photo_page"]} if images else {}),
                      "text": field(item.get("text", ""), 900), "topic": topic, "box": read_box(item.get("box")),
                      "student_answer": field(item.get("student_answer", ""), 900),
                      "options": [{"label": field(option.get("label", ""), 20), "text": field(option.get("text", ""), 500)}
                                  for option in options],
                      "marks": [{"kind": field(mark.get("kind", ""), 24), "box": read_box(mark.get("box"))}
                                for mark in marks if mark.get("box")]})
    photo = images[0][0] if images else read_base64(payload["photo"], MAX_IMAGE) if payload.get("photo") else None
    if document and not photo:
        raise ValueError("请先上传这名学生的批改试卷。")
    if source in ("student", "classroom") and (photo or items):
        raise ValueError("家庭情况和上课表现只接收对应的文字字段。")
    if source == "student" and (note or title):
        raise ValueError("家庭情况只保存已确认的主题词。")
    if source == "classroom" and not note:
        raise ValueError("请填写任课老师的评价或实际观察。")
    if source in ("homework", "exam") and not (note or photo or items):
        raise ValueError("请附上照片、填写备注或添加错题。")
    with db:
        if document:
            db.execute("BEGIN IMMEDIATE")
            existing = db.execute("SELECT record_id FROM paper_submissions WHERE document_id = ? AND student_id = ?",
                                  (document["id"], student)).fetchone()
            if existing:
                if existing["record_id"] == record_id:
                    return {"id": record_id}
                raise ValueError("该学生在这份文档下已归档，请从文档打开其已有记录。")
        db.execute("""
            INSERT INTO records(id, student_id, source, title, note, date, items, photo, photo_mime, details)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON CONFLICT(id) DO NOTHING
        """, (record_id, student, source, title or SOURCES[source], note,
              datetime.now().astimezone().isoformat(timespec="seconds"),
              json.dumps(items, ensure_ascii=False), photo, image_type(photo) if photo else None,
              json.dumps(details, ensure_ascii=False)))
        if document:
            db.execute("INSERT INTO paper_submissions VALUES (?, ?, ?)", (document["id"], student, record_id))
        if images:
            db.executemany("INSERT INTO paper_record_pages VALUES (?, ?, ?, ?)",
                           [(record_id, page, image, mime) for page, (image, mime) in enumerate(images[1:], 2)])
    return {"id": record_id}


def report(db, payload):
    view = state(db)
    scope = payload.get("scope")
    if scope == "class":
        group = next((row for row in view["classes"] if row["name"] == payload.get("name")), None)
    else:
        scope = "student"
        group = next((row for row in view["students"] if row["id"] == payload.get("id")), None)
    if not group:
        raise ValueError("请选择学生或班级。")
    ranks = group["ranks"]
    fallback = {}
    if ranks:
        evidence = [{key: row[key] for key in ("topic", "count", "record_count", "students")} for row in ranks[:6]]
        prompt = ("班级薄弱点统计" if scope == "class" else "个人错题统计") + "：" + json.dumps(evidence, ensure_ascii=False)
        config = model_settings.selected_model()
        if config:
            try:
                answer = vision.learning_report(config, prompt)
                return {"text": answer, "engine": f"{config.label} · {config.model}"}
            except vision.VisionError:
                fallback["notice"] = f"{config.label} 暂不可用，已使用本机分析。"
    if ranks and scanner_ready():
        try:
            answer = subprocess.run([str(HELPER), "report"], input=prompt, text=True,
                                    capture_output=True, timeout=30, check=True).stdout.strip()
            if answer:
                return {"text": answer, "engine": "端侧 AI 分析", **fallback}
        except (subprocess.SubprocessError, OSError):
            pass
    return {"text": rule_report(ranks, scope), "engine": "基于已确认错题的统计分析", **fallback}


class Handler(BaseHTTPRequestHandler):
    def send_bytes(self, data, mime, status=200, headers=None):
        self.send_response(status)
        self.send_header("Content-Type", mime)
        self.send_header("Content-Length", str(len(data)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Cache-Control", "no-store")
        for name, value in (headers or {}).items():
            self.send_header(name, value)
        self.end_headers()
        self.wfile.write(data)

    def send_json(self, value, status=200):
        self.send_bytes(json.dumps(value, ensure_ascii=False).encode(), "application/json; charset=utf-8", status)

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == "/api/launch":
            return self.send_json({"instance": launch_id()})
        if path == "/api/state":
            with closing(database()) as db:
                return self.send_json(state(db))
        if path == "/api/model-settings":
            return self.send_json(model_settings.public_settings())
        if path.startswith("/api/diagnoses/"):
            with closing(database()) as db:
                return self.send_json({"report": diagnosis.stored(db, path.rsplit("/", 1)[-1])})
        if path == "/api/template":
            return self.send_bytes(template(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                                   headers={"Content-Disposition": 'attachment; filename="class-roster.xlsx"'})
        question_path = re.fullmatch(r"/api/question-photo/([^/]+)/(q\d+)", path)
        if question_path:
            owner, qid = question_path.groups()
            try:
                with closing(database()) as db:
                    doc = paper_documents.get(db, owner)
                    question = next(q for q in doc["questions"] if q["id"] == qid)
                    page = question.get("page", 1)
                    if page == 1:
                        photo = db.execute("SELECT photo FROM paper_documents WHERE id = ?", (owner,)).fetchone()
                    else:
                        photo = db.execute("SELECT photo FROM paper_template_pages WHERE document_id = ? AND page = ?",
                                           (owner, page)).fetchone()
                return self.send_bytes(crop_photo(photo["photo"], question.get("box")), "image/jpeg")
            except (StopIteration, ValueError):
                return self.send_json({"error": "找不到可用的原题截图。"}, 404)
        photo_path = re.fullmatch(r"/api/(paper-template|photo)/([^/]+)(?:/([1-9][0-9]?))?", path)
        if photo_path:
            kind, owner, page = photo_path.groups()
            page = int(page or 1)
            with closing(database()) as db:
                if kind == "paper-template":
                    query = ("SELECT photo, photo_mime FROM paper_documents WHERE id = ?" if page == 1 else
                             "SELECT photo, photo_mime FROM paper_template_pages WHERE document_id = ? AND page = ?")
                else:
                    query = ("SELECT photo, photo_mime FROM records WHERE id = ?" if page == 1 else
                             "SELECT photo, photo_mime FROM paper_record_pages WHERE record_id = ? AND page = ?")
                row = db.execute(query, (owner,) if page == 1 else (owner, page)).fetchone()
            if row and row["photo"]:
                return self.send_bytes(row["photo"], row["photo_mime"])
        else:
            name = path.removeprefix("/") if path != "/" else "index.html"
            if name in ("index.html", "app.js", "styles.css", "sample-paper.png", "review-paper.png", "template-paper.png",
                        "components/student-picker.js", "components/record-form.js", "components/paper-preview.js",
                        "components/model-settings.js", "components/diagnosis-report.js", "components/math.js",
                        "components/paper-documents.js", "components/question-figure.js", "components/delivery-preview.js",
                        "components/batch-papers.js", "paper-form.docx",
                        "vendor/katex/katex.min.js", "vendor/katex/katex.min.css") or re.fullmatch(
                           r"vendor/katex/fonts/KaTeX_[A-Za-z0-9-]+\.(woff2?|ttf)", name):
                file = STATIC / name
                if file.is_file():
                    return self.send_bytes(file.read_bytes(), mimetypes.guess_type(file)[0])
        self.send_json({"error": "页面不存在。"}, 404)

    def do_POST(self):
        try:
            expected = {"http://127.0.0.1:" + str(self.server.server_port),
                        "http://localhost:" + str(self.server.server_port)}
            if self.headers.get("Origin") and self.headers["Origin"] not in expected:
                return self.send_json({"error": "请从本机应用页面提交。"}, 403)
            path = urlsplit(self.path).path
            size = int(self.headers.get("Content-Length", "0"))
            limit = 67_000_000 if path in ("/api/paper-documents", "/api/records") else 15_000_000
            if not 0 < size <= limit:
                raise ValueError("上传内容为空或过大。")
            payload = json.loads(self.rfile.read(size))
            if not isinstance(payload, dict):
                raise ValueError("提交格式有误。")
            if path == "/api/model-settings":
                return self.send_json(model_settings.save_settings(payload))
            if path == "/api/model-settings/test":
                configuration = model_settings.test_configuration(payload)
                try:
                    vision.test_connection(configuration)
                except vision.VisionError as error:
                    return self.send_json({"error": str(error)}, 502)
                return self.send_json({"message": f"{configuration.label} 已连接 · {configuration.model}"})
            if path == "/api/family-tags":
                return self.send_json(extract_tags(payload.get("text"), HELPER if scanner_ready() else None))
            if path == "/api/template-topics":
                try:
                    return self.send_json(template_topics(payload))
                except vision.VisionError as error:
                    return self.send_json({"error": str(error)}, 502)
            if path == "/api/question-figure":
                try:
                    return self.send_json(inspect_figure(payload))
                except vision.VisionError as error:
                    return self.send_json({"error": str(error)}, 502)
            if path in ("/api/ocr", "/api/template-ocr"):
                data = read_base64(payload.get("photo"), MAX_IMAGE)
                doc_id = payload.get("document_id")
                document = None
                identity_roster = None
                identify_student = payload.get("identify_student") is True
                if doc_id and path == "/api/ocr":
                    with closing(database()) as db:
                        document = paper_documents.get(db, field(doc_id, 80))
                        if identify_student:
                            identity_roster = list(db.execute(
                                "SELECT id, name, number FROM students WHERE classroom = ?", (document["classroom"],)))
                if identify_student and identity_roster is None:
                    raise ValueError("请先打开选定班级的作业或考试文档。")
                return self.send_json(recognize(data, image_type(data), not identify_student and payload.get("vision") is True,
                                                payload.get("vision_target"), document, path == "/api/template-ocr",
                                                payload.get("template_page"), identity_roster))
            with closing(database()) as db:
                if path == "/api/delivery-demo":
                    result = delivery_demo.install(db, (STATIC / "template-paper.png").read_bytes())
                elif path == "/api/import":
                    rows = parse_roster(read_base64(payload.get("file"), 5_000_000),
                                        field(payload.get("filename", ""), 300))
                    with db:
                        for classroom, number, name in rows:
                            if db.execute("SELECT 1 FROM classrooms WHERE name = ? AND demo = 1", (classroom,)).fetchone():
                                raise ValueError("这个班级名用于演示，请在 Excel 中填写实际班级名。")
                            db.execute("INSERT INTO classrooms(name) VALUES (?) ON CONFLICT DO NOTHING", (classroom,))
                            import_student(db, classroom, number, name)
                    result = {"count": len(rows), "classes": list(dict.fromkeys(row[0] for row in rows))}
                elif path == "/api/records":
                    result = archive(db, payload)
                elif path == "/api/paper-documents":
                    first, *extra = read_paper_photos(payload.get("photos", [payload.get("photo")]))
                    result = paper_documents.create(db, str(UUID(payload.get("id", ""))), payload, first[0],
                                                    first[1], field, read_box, extra)
                elif path == "/api/report":
                    result = report(db, payload)
                elif path == "/api/diagnoses":
                    mode = payload.get("mode", "local")
                    if mode not in ("local", "model"):
                        raise ValueError("请选择诊断方式。")
                    try:
                        result = diagnosis.generate(db, field(payload.get("record_id", ""), 80),
                                                    mode, payload.get("target"), payload.get("regenerate") is True)
                    except diagnosis.DiagnosisBusy as error:
                        return self.send_json({"error": str(error)}, 409)
                else:
                    return self.send_json({"error": "接口不存在。"}, 404)
            self.send_json(result)
        except (ValueError, TypeError, AttributeError, KeyError) as error:
            self.send_json({"error": str(error) or "请检查提交内容。"}, 400)
        except (sqlite3.Error, OSError):
            self.send_json({"error": "本地数据处理失败，请重试。"}, 500)


def main():
    global DATABASE
    parser = argparse.ArgumentParser(description="班小秘教师工作台")
    parser.add_argument("--port", type=int, help="指定端口。默认优先使用 8765，必要时自动切换到空闲端口")
    parser.add_argument("--data", type=Path, default=DATABASE)
    parser.add_argument("--open", action="store_true", help="启动后在默认浏览器中打开工作台")
    args = parser.parse_args()
    DATABASE = args.data
    init_database()
    port_file = DATABASE.with_suffix(".port")
    try:
        server, port = bind_server(args.port, port_file)
    except OSError as error:
        if error.errno != errno.EADDRINUSE:
            raise
        parser.exit(1, f"指定的端口 {args.port} 已被占用。直接双击启动文件即可自动选择端口。\n")
    remember_launch(port, port_file)
    if server is None:
        url = local_url(port)
        print(f"班小秘已经在运行  {url}", flush=True)
        if args.open:
            open_browser(url)
        return
    with server:
        prepare_scanner()
        url = local_url(server.server_port)
        print(f"班小秘已启动  {url}", flush=True)
        if args.open:
            open_browser(url)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
