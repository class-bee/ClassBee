import base64
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch
from uuid import uuid4

from backend.services import paper_documents
from backend.services.template_matching import match_to_template, matching_page
import server


class PaperDocumentsTests(unittest.TestCase):
    def setUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        replacement = patch.object(server, "DATABASE", Path(folder.name) / "test.sqlite3")
        replacement.start()
        self.addCleanup(replacement.stop)
        server.init_database()
        self.db = server.database()
        self.addCleanup(self.db.close)
        self.classroom = "五年级二班（演示）"
        self.photo = (server.STATIC / "template-paper.png").read_bytes()
        self.graded = base64.b64encode((server.STATIC / "review-paper.png").read_bytes()).decode()
        self.original = {"number": "7", "text": "哪一个算式的结果是 42？", "topic": "乘法口诀",
                         "options": [{"label": "A", "text": "6×7"}], "box": None}

    def create_document(self, source):
        doc_id = str(uuid4())
        paper_documents.create(self.db, doc_id, {
            "classroom": self.classroom, "title": "专项练习" if source == "homework" else "2026年12月月考",
            "source": source, "occurred_on": "2026-12-03", "questions": [self.original],
        }, self.photo, "image/png", server.field, server.read_box)
        return doc_id

    def submission(self, doc_id, student, source="homework"):
        return {"id": str(uuid4()), "student_id": student, "source": source, "document_id": doc_id,
                "photo": self.graded, "items": [{"template_question_id": "q1", "text": "手写答案误当题干",
                                                "topic": "无关的知识点", "student_answer": "B"}]}

    def test_uses_canonical_question_and_counts_each_student_once(self):
        doc_id = self.create_document("homework")
        first = self.submission(doc_id, 1)
        server.archive(self.db, first)
        server.archive(self.db, first)
        with self.assertRaisesRegex(ValueError, "已归档"):
            server.archive(self.db, self.submission(doc_id, 1))
        server.archive(self.db, self.submission(doc_id, 2))
        state = server.state(self.db)
        saved = next(record for record in state["records"] if record["id"] == first["id"])
        self.assertEqual(saved["document_id"], doc_id)
        item = saved["items"][0]
        for field in ("number", "text", "topic", "options"):
            self.assertEqual(item[field], self.original[field])
        self.assertEqual(item["student_answer"], "B")
        self.assertCountEqual(state["documents"][0]["questions"][0]["student_ids"], [1, 2])

    def test_exam_scope_and_no_error_submission(self):
        doc_id = self.create_document("exam")
        with self.assertRaisesRegex(ValueError, "不一致"):
            server.archive(self.db, self.submission(doc_id, 1))
        with self.db:
            self.db.execute("INSERT INTO classrooms(name) VALUES ('其他班')")
            other = self.db.execute("INSERT INTO students(name, number, classroom) VALUES ('测试', '1', '其他班')").lastrowid
        with self.assertRaisesRegex(ValueError, "不一致"):
            server.archive(self.db, self.submission(doc_id, other, "exam"))
        payload = self.submission(doc_id, 1, "exam")
        payload["items"] = []
        with self.assertRaisesRegex(ValueError, "无错题"):
            server.archive(self.db, payload)
        server.archive(self.db, {**payload, "confirmed_no_errors": True})
        document = server.state(self.db)["documents"][0]
        self.assertEqual(document["submitted"][0]["wrong_count"], 0)
        self.assertEqual(document["questions"][0]["student_ids"], [])

    def test_uses_aligned_mark_and_preserves_unmatched(self):
        questions = [
            {**self.original, "id": str(i), "number": str(i), "box": {"x": x, "y": y, "w": .25, "h": .07}}
            for i, (x, y) in enumerate(((.05, .15), (.55, .15), (.05, .35), (.55, .35)), 1)
        ]
        rows = []
        for q in questions:
            x, y = q["box"]["x"], q["box"]["y"]
            rows.append({**q, "box": {**q["box"], "y": y + .13 * x}, "marks": [], "marked": False, "status": "context"})
        rows[1].update(marked=True, status="matched",
                       marks=[{"kind": "deduction", "box": {"x": .73, "y": .295, "w": .02, "h": .02}}])
        rows.append({"number": "", "box": {"x": .2, "y": .8, "w": .02, "h": .02},
                     "marks": [], "marked": True, "status": "unmatched"})
        result, aligned = match_to_template(questions, rows)
        self.assertTrue(aligned)
        self.assertEqual([(row["template_question_id"], row["marked"]) for row in result], [("2", True), ("", False)])

    def test_identical_question_numbers_use_printed_text_for_page_matching(self):
        page_one = [{"number": "1", "text": "计算长方形的周长"}, {"number": "2", "text": "计算正方形的面积"}]
        page_two = [{"number": "1", "text": "比较两个分数的大小"}, {"number": "2", "text": "画出两个相等的角度"}]
        document = {"page_count": 2, "questions": page_one + [{**q, "page": 2} for q in page_two]}
        self.assertEqual(matching_page(document, page_two), 2)
        self.assertEqual(matching_page(document, page_one), 1)
        self.assertIsNone(matching_page(document, [{"number": q["number"], "text": ""} for q in page_two]))

    def test_archive_with_reversed_pages_rejects_question_from_wrong_original(self):
        doc_id = str(uuid4())
        page_two = {**self.original, "page": 2, "text": "比较两个分数的大小", "topic": "分数大小比较"}
        second_photo = base64.b64decode(self.graded)
        paper_documents.create(self.db, doc_id, {
            "classroom": self.classroom, "title": "两页月考", "source": "exam",
            "occurred_on": "2026-12-04", "questions": [self.original, page_two],
        }, self.photo, "image/png", server.field, server.read_box, [(second_photo, "image/png")])
        payload = self.submission(doc_id, 1, "exam")
        payload.update(photos=[self.graded, base64.b64encode(self.photo).decode()], template_pages=[2, 1])
        payload["items"][0]["photo_page"] = 1
        with self.assertRaisesRegex(ValueError, "对应的空白卷页面"):
            server.archive(self.db, payload)
        payload["items"][0]["template_question_id"] = "q2"
        server.archive(self.db, payload)
        state = server.state(self.db)
        saved = next(record for record in state["records"] if record["id"] == payload["id"])
        doc = state["documents"][0]
        self.assertEqual(doc["page_count"], 2)
        self.assertEqual(doc["questions"][0]["student_ids"], [])
        self.assertEqual(doc["questions"][1]["student_ids"], [1])
        self.assertEqual(saved["items"][0]["text"], page_two["text"])
        self.assertEqual(saved["details"]["paper_pages"], [2, 1])
        extra = self.db.execute("SELECT photo FROM paper_record_pages WHERE record_id = ? AND page = 2",
                                (payload["id"],)).fetchone()
        self.assertEqual(extra["photo"], self.photo)
