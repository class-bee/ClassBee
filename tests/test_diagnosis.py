import io
import json
from contextlib import closing
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from uuid import uuid4

from backend.ai import client, settings
from backend.services import diagnosis
import server


class DiagnosisTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        runtime = Path(folder.name)
        for module, name, path in ((server, "DATABASE", runtime / "test.sqlite3"),
                                   (settings, "CONFIG_FILE", runtime / "api.json"),
                                   (settings, "OLD_FILE", runtime / "old.json")):
            replacement = patch.object(module, name, path)
            replacement.start()
            self.addCleanup(replacement.stop)
        server.init_database()
        self.db = server.database()
        self.addCleanup(self.db.close)
        self.record_id = str(uuid4())
        self.student = self.db.execute("SELECT id FROM students LIMIT 1").fetchone()["id"]
        server.archive(self.db, {
            "id": self.record_id, "source": "exam", "student_id": self.student, "items": [
                {"number": "7", "topic": "乘法口诀", "text": "哪一个算式的结果是42？",
                 "student_answer": "B", "options": [{"label": "A", "text": "6×7"}, {"label": "B", "text": "7×7"}]},
                {"number": "12", "topic": "几何", "text": "如图，求角 A 的度数。"},
            ],
        })

    def test_local_report_uses_archived_paper_and_can_be_reopened(self):
        value = diagnosis.generate(self.db, self.record_id, "local", None)
        self.assertEqual(value["items"][0]["question_id"], "q1")
        self.assertIn("选择前", value["items"][0]["error_hypotheses"][0]["inference"])
        self.assertIn(r"\times", value["items"][0]["variant"]["answer"])
        self.assertEqual(value["skipped"][0]["question_id"], "q2")
        self.assertEqual(value, diagnosis.generate(self.db, self.record_id, "local", None))
        with closing(server.database()) as reopened:
            self.assertEqual(value, diagnosis.stored(reopened, self.record_id))

    def test_online_model_returns_structured_report_and_bad_output_is_rejected(self):
        config = settings.configured_model("deepseek", {"model": "deepseek-flash", "key": "fake"})
        model_result = {"summary": "乘法口诀练习", "items": [{
            "question_id": "q1", "knowledge_points": ["乘法口诀"],
            "error_hypotheses": [{"inference": "可能未核对积。", "evidence": "原答 B"}],
            "solution_steps": [r"\(6\times7=42\)"],
            "variant": {"stem": "写一个积为 56 的算式。", "answer": r"\(7\times8=56\)", "solution_steps": ["用乘法口诀。"]},
        }]}
        wire = {"status": "completed", "output": [{"type": "message", "content": [
            {"type": "output_text", "text": json.dumps(model_result)}
        ]}]}
        target = [config.provider, config.host, config.model]
        with patch.object(settings, "selected_model", return_value=config):
            with patch.object(client, "http_open", return_value=io.BytesIO(json.dumps(wire).encode())) as gateway:
                generated = diagnosis.generate(self.db, self.record_id, "model", target)
                body = json.loads(gateway.call_args.args[0].data)
                self.assertEqual(body["text"]["format"]["name"], "knowledge_diagnosis")
                content = json.loads(body["input"][0]["content"])
                self.assertEqual(len(content["questions"]), 1)
                self.assertNotIn("student_id", content["questions"][0])
            self.assertEqual(generated["items"][0]["variant"]["answer"], model_result["items"][0]["variant"]["answer"])
            model_result["items"][0]["question_id"] = "q99"
            with patch.object(client, "question_diagnosis", return_value=model_result):
                recovered = diagnosis.generate(self.db, self.record_id, "model", target, regenerate=True)
            self.assertIn("保留上一份", recovered["notice"])
            self.assertEqual(diagnosis.stored(self.db, self.record_id), generated)

    def test_missing_student_answer_clears_inferred_cause(self):
        items = [{"question_id": "q1", "knowledge_points": ["分数"], "error_hypotheses": [{"inference": "无依据"}],
                  "solution_steps": ["比较分子"], "variant": {"stem": "比较大小", "answer": "二分之一大",
                                                                  "solution_steps": ["比较分子"]}}]
        self.assertEqual(diagnosis.validate_questions([{"question_id": "q1", "student_answer": ""}], items)[0]["error_hypotheses"], [])
