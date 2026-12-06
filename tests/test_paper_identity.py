import unittest

from backend.services.paper_identity import identify


ROSTER = [{"id": 11, "name": "林小宇", "number": "1"},
          {"id": 22, "name": "陈思远", "number": "2"},
          {"id": 33, "name": "林小宇", "number": "3"}]


def line(text, x=.18, y=.08, w=.3, h=.025, confidence=.95):
    return {"text": text, "box": {"x": x, "y": y, "w": w, "h": h}, "confidence": confidence}


class PaperIdentityTests(unittest.TestCase):
    def test_requires_both_fields_and_handles_same_names(self):
        same_name = identify([line("姓名：林小宇 学号：３")], ROSTER)
        self.assertEqual(same_name, {"name": "林小宇", "number": "3", "student_id": 33, "status": "matched"})
        for fragment in ("姓名：林小宇", "学号：1"):
            self.assertEqual(identify([line(fragment)], ROSTER)["status"], "unreadable")

    def test_numbered_demo_names_must_also_match_the_roster(self):
        roster = [{"id": 45, "name": "学生45", "number": "45"}]
        self.assertEqual(identify([line("姓名：学生45 学号：45")], roster)["student_id"], 45)
        self.assertEqual(identify([line("姓名：学生44 学号：45")], roster)["status"], "conflict")
        self.assertIsNone(identify([line("姓名：45 学号：45")], roster)["student_id"])

    def test_conflicting_fields_and_unknown_student_are_not_assigned(self):
        examples = [("姓名：林小宇 学号：2", "conflict"), ("姓名：林小宇 学号：9", "not_found"),
                    ("姓名：林小宇 学号：1 学号：3", "conflict")]
        for text, status in examples:
            with self.subTest(text=text):
                result = identify([line(text)], ROSTER)
                self.assertEqual(result["status"], status)
                self.assertIsNone(result["student_id"])

    def test_separate_ocr_boxes_on_same_baseline(self):
        results = [line("姓名：", w=.08), line("陈思远", x=.29, y=.081, w=.1),
                   line("学号：", x=.61, w=.08), line("2", x=.7, w=.025)]
        self.assertEqual(identify(results, ROSTER)["student_id"], 22)
        results[-1] = line("2", x=.7, y=.154, w=.025)
        self.assertEqual(identify(results, ROSTER)["status"], "unreadable")

    def test_excludes_low_confidence_binding_and_question_text(self):
        text = "姓名：陈思远 学号：2"
        for rejected in (line(text, confidence=.25), line(text, x=.019), line(text, y=.39)):
            with self.subTest(rejected=rejected):
                self.assertIsNone(identify([rejected], ROSTER)["student_id"])
