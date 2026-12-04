"""Run the trial workflow against an isolated, loopback-only test database."""

import argparse
import base64
from contextlib import contextmanager
from datetime import date
from http.server import ThreadingHTTPServer
import io
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory
from threading import Thread
from urllib.request import Request, urlopen
from unittest.mock import patch
from uuid import uuid4
from xml.etree import ElementTree as ET
from zipfile import ZipFile

from backend.ai import settings
import server


ROOT = Path(__file__).resolve().parents[1]
DEMO_CASES = (
    {"file": "static/sample-paper.png", "wrong": ["3", "5"]},
    {"file": "static/review-paper.png", "wrong": ["6", "7", "9"], "unassigned": 1},
)


def check(condition, error):
    if not condition:
        raise AssertionError(error)


@contextmanager
def isolated_site(folder):
    with patch.object(server, "DATABASE", folder / "trial.sqlite3"), \
         patch.object(settings, "CONFIG_FILE", folder / "model-settings.json"), \
         patch.object(settings, "OLD_FILE", folder / "vision.json"), \
         patch.dict(settings.os.environ, {"OPENAI_API_KEY": "", "DEEPSEEK_API_KEY": ""}):
        settings.save_settings({"provider": "local"})
        server.init_database()
        with ThreadingHTTPServer(("127.0.0.1", 0), server.Handler) as http:
            thread = Thread(target=http.serve_forever, daemon=True)
            thread.start()
            try:
                yield f"http://127.0.0.1:{http.server_port}"
            finally:
                http.shutdown()
                thread.join()


def req(base, path, payload=None):
    request = Request(base + path, data=json.dumps(payload, ensure_ascii=False).encode() if payload is not None else None,
                      headers={"Content-Type": "application/json"})
    with urlopen(request, timeout=30) as result:
        return json.load(result)


def encode(data):
    return base64.b64encode(data).decode()


def xlsx_for_trial(base):
    with urlopen(base + "/api/template", timeout=5) as response:
        sample = response.read()
    sheet_name = "xl/worksheets/sheet1.xml"
    main = "{http://schemas.openxmlformats.org/spreadsheetml/2006/main}"
    output = io.BytesIO()
    with ZipFile(io.BytesIO(sample)) as source, ZipFile(output, "w") as target:
        for entry in source.infolist():
            data = source.read(entry)
            if entry.filename == sheet_name:
                sheet = ET.fromstring(data)
                sheet_data = sheet.find(main + "sheetData")
                sheet_data.remove(list(sheet_data)[1])
                index = 2
                for classroom, size in (("验收一班", 50), ("验收二班", 4)):
                    for number in range(1, size+1):
                        row = ET.SubElement(sheet_data, main + "row", {"r": str(index)})
                        for col, text in (("A", f"验收学生 {number:02}"), ("C", classroom)):
                            cell = ET.SubElement(row, main + "c", {"r": f"{col}{index}", "t": "inlineStr"})
                            ET.SubElement(ET.SubElement(cell, main + "is"), main + "t").text = text
                        cell = ET.SubElement(row, main + "c", {"r": f"B{index}"})
                        ET.SubElement(cell, main + "v").text = str(number)
                        index += 1
                data = ET.tostring(sheet, encoding="utf-8")
            target.writestr(entry, data)
    return output.getvalue()


def assess_paper(base, image, case):
    reply = req(base, "/api/ocr", {"photo": encode(image.read_bytes())})
    found = {row["number"] for row in reply["rows"] if row["marked"] and row["number"]}
    expected = {str(number) for number in case["wrong"]}
    unresolved = sum(row["status"] == "unmatched" for row in reply["rows"])
    return {"file": image.name, "correct": sorted(found & expected), "missed": sorted(expected - found),
            "extra": sorted(found - expected), "unassigned": unresolved,
            "passed": found == expected and ("unassigned" not in case or unresolved == case["unassigned"])}, reply["rows"]


def roster_and_archive(base, rows, photo):
    roster = req(base, "/api/import", {"filename": "双班验收名单.xlsx", "file": encode(xlsx_for_trial(base))})
    check(roster["count"] == 54 and len(roster["classes"]) == 2, "两班名册导入数量不一致")
    people = req(base, "/api/state")["students"]
    class_a = [s for s in people if s["classroom"] == "验收一班"]
    class_b = [s for s in people if s["classroom"] == "验收二班"]
    check([s["number"] for s in class_a] == [str(i) for i in range(1, 51)], "50 人学号排序错误")
    check(class_a[0]["id"] != class_b[0]["id"], "两班相同学号发生串档")

    chosen = {row["number"]: row for row in rows if row["marked"]}

    def save(student, source, items, **extra):
        payload = {"id": str(uuid4()), "student_id": student["id"], "source": source, "items": items, **extra}
        check(req(base, "/api/records", payload)["id"] == payload["id"], "归档 ID 不一致")
        return payload

    first = save(class_a[0], "exam", [chosen["7"], chosen["9"]], photo=encode(photo.read_bytes()))
    req(base, "/api/records", first)
    save(class_a[0], "homework", [chosen["7"]])
    save(class_a[-1], "exam", [chosen["7"]])
    save(class_b[0], "exam", [chosen["7"]])
    save(class_a[-1], "student", [], family_tags=["父母外出务工"])
    save(class_a[-1], "classroom", [], note="主动回答问题", subject="数学", teacher_name="验收老师",
         occurred_on=date.today().isoformat())

    state = req(base, "/api/state")
    rooms = {row["name"]: row for row in state["classes"]}
    ranks_a = {x["topic"]: x for x in rooms["验收一班"]["ranks"]}
    ranks_b = {x["topic"]: x for x in rooms["验收二班"]["ranks"]}
    topic = chosen["7"]["topic"]
    check((ranks_a[topic]["students"], ranks_a[topic]["count"], ranks_a[topic]["share"]) == (2, 3, 4),
          "一班重复记录、人数去重或分母有误")
    check((ranks_b[topic]["students"], ranks_b[topic]["count"], ranks_b[topic]["share"]) == (1, 1, 25),
          "二班统计不应计入其他班级")
    check(chosen["6"]["topic"] not in ranks_a, "未勾选错题进入班级统计")
    check(len([item for item in state["records"] if item["id"] == first["id"]]) == 1, "重复提交产生了重复记录")

    online_mode = state.get("model_api")
    check(online_mode is None, "验收测试应使用本机模式")
    result = req(base, "/api/diagnoses", {"record_id": first["id"], "mode": "local"})
    questions = result["items"]
    check(len(questions) == 2 and not result["skipped"], "报告应只包含两道确认错题")
    check(all(q["variant"]["answer"] and q["solution_steps"] for q in questions), "报告缺少变式题或解题步骤")
    check(questions[0]["variant"]["answer"] == r"\(7 \times 8=56\)", "乘法变式题答案与核算值不符")
    check(questions[1]["variant"]["answer"] == r"\(\frac{3}{7}<\frac{5}{7}\)", "分数变式题答案与核算值不符")
    check(req(base, "/api/diagnoses/" + first["id"])["report"] == result, "重新打开报告与生成结果不一致")
    with urlopen(base + "/api/photo/" + first["id"], timeout=5) as response:
        check(response.read() == photo.read_bytes(), "原图未完整归档")
    with urlopen(base + "/vendor/katex/fonts/KaTeX_Main-Regular.woff2", timeout=5) as response:
        check(response.read(4) == b"wOF2", "离线公式字体不可用")
    return {"imported": 54, "diagnosed": len(questions), "idempotent_archive": True,
            "class_a": {"topic": topic, "students": 2, "errors": 3, "share_percent": 4},
            "class_b": {"topic": topic, "students": 1, "errors": 1, "share_percent": 25}}


def main():
    parser = argparse.ArgumentParser(description="运行班小秘本机验收。每次使用隔离数据库。")
    parser.add_argument("--labels", type=Path, help="脱敏图片的人工标注 JSON 路径")
    options = parser.parse_args()
    if not server.scanner_ready():
        parser.exit(2, "本机 OCR 尚未准备，请先运行启动文件。\n")
    with TemporaryDirectory(prefix="bxm-acceptance-") as scratch:
        folder = Path(scratch)
        with isolated_site(folder) as base:
            results = []
            review_rows = None
            for case in DEMO_CASES:
                result, rows = assess_paper(base, ROOT / case["file"], case)
                results.append(result)
                if case["file"].endswith("review-paper.png"):
                    review_rows = rows
            photo = ROOT / "static/review-paper.png"
            if Path("/usr/bin/sips").exists():
                jpeg = folder / "review-compressed.jpg"
                subprocess.run(["/usr/bin/sips", "-s", "format", "jpeg", "-s", "formatOptions", "65", "-Z", "1000",
                                str(photo), "--out", str(jpeg)], capture_output=True, check=True)
                result, _ = assess_paper(base, jpeg, DEMO_CASES[1])
                results.append(result)
                tilted = folder / "review-tilted-7deg.jpg"
                subprocess.run(["/usr/bin/sips", "-r", "7", "-s", "format", "jpeg", "-s", "formatOptions", "65",
                                "-Z", "1050", str(photo), "--out", str(tilted)], capture_output=True, check=True)
                result, _ = assess_paper(base, tilted, DEMO_CASES[1])
                results.append(result)
            check(all(row["passed"] for row in results), json.dumps(results, ensure_ascii=False))
            flow = roster_and_archive(base, review_rows, photo)
            real = []
            if options.labels:
                labels = json.loads(options.labels.read_text())
                for case in labels["papers"]:
                    result, _ = assess_paper(base, options.labels.parent / case["file"], case)
                    real.append(result)
            print(json.dumps({"fixture_results": results, "flow": flow, "labeled_results": real},
                             ensure_ascii=False, indent=2))
            if real and not all(row["passed"] for row in real):
                raise SystemExit(1)


if __name__ == "__main__":
    main()
