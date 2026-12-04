from datetime import datetime
import json
import re
from threading import Lock

from backend.ai import client, settings
from backend.services import local_diagnosis

ACTIVE = set()
LOCK = Lock()
GRAPH_REFERENCE = re.compile(r"如图|看图|右图|左图|下图|下面的图形|按顺序填数|按规律填数")


class DiagnosisBusy(Exception):
    pass


def stored(db, record_id):
    row = db.execute("SELECT payload FROM diagnosis_reports WHERE record_id = ?", (record_id,)).fetchone()
    return json.loads(row["payload"]) if row else None


def questions_from(items):
    questions, skipped = [], []
    for index, item in enumerate(items, 1):
        question_id = f"q{index}"
        stem = item.get("text", "").strip()
        if not stem:
            skipped.append({"question_id": question_id, "reason": "缺少已确认题干。"})
            continue
        parts = item.get("visual_parts", [])
        description = item.get("visual_description", "").strip()
        conditions = "\n".join(filter(None, [description, *(
            f"{part['label']} {part['content']}" for part in parts if part["content"]
        )]))
        if (GRAPH_REFERENCE.search(stem) or item.get("visual_type", "text") != "text") and not conditions:
            skipped.append({"question_id": question_id, "reason": "题干依赖插图。请先用文字补全图中条件。"})
            continue
        question = {"question_id": question_id, "stem": stem, "topic": item.get("topic", ""),
                    "options": item.get("options", []), "student_answer": item.get("student_answer", "")}
        if conditions:
            question["visual_conditions"] = conditions
        questions.append(question)
    return questions, skipped


def validate_questions(questions, items):
    expected = {row["question_id"]: row for row in questions}
    found = {row["question_id"]: row for row in items}
    if len(items) != len(expected) or set(found) != set(expected):
        raise client.VisionError("报告题号和已确认错题不一致。")
    result = []
    for question_id, question in expected.items():
        item = found[question_id]
        exercise = item["variant"]
        if not (any(point.strip() for point in item["knowledge_points"])
                and any(step.strip() for step in item["solution_steps"])
                and exercise["stem"].strip() and exercise["answer"].strip()
                and any(step.strip() for step in exercise["solution_steps"])):
            raise client.VisionError("报告缺少知识点、解题步骤或变式题。")
        if not question["student_answer"].strip():
            item["error_hypotheses"] = []
        result.append(item)
    return result


def model_report(config, questions):
    summaries, items = [], []
    for offset in range(0, len(questions), 8):
        batch = questions[offset:offset+8]
        result = client.question_diagnosis(config, batch)
        items.extend(validate_questions(batch, result["items"]))
        if result["summary"].strip():
            summaries.append(result["summary"].strip())
    return " ".join(summaries), items


def local_report(questions):
    items, skipped = [], []
    for row in questions:
        result = local_diagnosis.diagnose(row)
        if result:
            items.append(result)
        else:
            skipped.append({"question_id": row["question_id"], "reason": "本机尚未覆盖这类题型，可用已配置的在线模型复核。"})
    groups = list(dict.fromkeys(point for item in items for point in item["knowledge_points"]))
    summary = f"本机已诊断 {len(items)} 道题。" + (f"涉及{'、'.join(groups)}。" if groups else "")
    return summary, items, skipped


def generate(db, record_id, mode, target, regenerate=False):
    with LOCK:
        if record_id in ACTIVE:
            raise DiagnosisBusy("这份试卷已有诊断正在生成。")
        ACTIVE.add(record_id)
    try:
        previous = stored(db, record_id)
        if previous and not regenerate:
            return previous
        found = db.execute("SELECT items, source FROM records WHERE id = ?", (record_id,)).fetchone()
        if not found or found["source"] not in ("homework", "exam"):
            raise ValueError("只可为已经归档的考试或作业生成诊断报告。")
        items = json.loads(found["items"])
        if not items:
            raise ValueError("这条记录还没有已确认的错题。")
        questions, skipped = questions_from(items)
        notice = ""
        if mode == "model" and questions:
            config = settings.selected_model()
            if not config or target != [config.provider, config.host, config.model]:
                raise ValueError("当前模型配置有变化，请刷新并重新确认。")
            try:
                summary, result = model_report(config, questions)
                engine = f"{config.label} · {config.model}"
            except (client.VisionError, OSError):
                if previous:
                    return {**previous, "notice": "本次在线生成未完成，已保留上一份报告。"}
                mode = "local"
                notice = "在线诊断未完成，已展示本机支持题型的结果。"
        else:
            mode = "local"
        if mode == "local":
            summary, result, unsupported = local_report(questions)
            skipped += unsupported
            engine = "本机题型规则"
        report = {"record_id": record_id, "mode": mode, "engine": engine, "summary": summary, "items": result,
                  "skipped": skipped, "notice": notice, "generated_at": datetime.now().astimezone().isoformat(timespec="seconds")}
        with db:
            db.execute("""INSERT INTO diagnosis_reports(record_id, payload) VALUES (?, ?)
                          ON CONFLICT(record_id) DO UPDATE SET payload = excluded.payload""",
                       (record_id, json.dumps(report, ensure_ascii=False)))
        return report
    finally:
        with LOCK:
            ACTIVE.discard(record_id)
