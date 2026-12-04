import io
import json
import unittest
from unittest.mock import patch

from backend.ai import client
from backend.ai.settings import ModelConfig
from backend.services.extraction import candidates, merge_visual


def box(x, y, w=.18, h=.022):
    return {"x": x, "y": y, "w": w, "h": h}


def line(text, x, y, w=.25):
    return {"text": text, "box": box(x, y, w)}


def mark(kind, x, y):
    return {"kind": kind, "box": box(x, y, .025, .024)}


def region(x, y, w, h):
    return {"page": 1, "x": x, "y": y, "width": w, "height": h}


def visual_candidate():
    return {"status": "matched", "question_no": "12", "stem": "比较分数的大小。", "options": [],
            "student_answer": "A", "answer_status": "readable", "question_regions": [region(80, 100, 450, 120)],
            "marks": [{"kind": "cross", "region": region(80, 100, 27, 30), "visible_text": None}],
            "missing_parts": []}


class PaperExtractionTests(unittest.TestCase):
    def test_adjacent_full_width_questions_and_orphan(self):
        scan = {
            "lines": [line("6. 5个6相加，写成乘法。", .08, .24),
                      line("这个算式中6表示什么？", .59, .275),
                      line("答：6表示份数。", .10, .315),
                      line("7. 哪一个算式的结果是42？", .08, .35),
                      line("A. 6×7 B. 7×7", .08, .38),
                      line("答：B", .08, .41),
                      line("8. 求两个数的差。", .08, .46),
                      line("9. 比较两个分数的大小。", .08, .54),
                      line("A. 2/5大 B. 3/5大", .55, .58),
                      line("学生作答：A", .12, .62),
                      line("-2", .88, .62, .038),
                      line("10. 计算4×(18−6)。", .08, .69),
                      line("第1页", .35, .83)],
            "marks": [mark("cross", .82, .305), mark("slash", .29, .405),
                      mark("correct", .74, .73), mark("cross", .25, .88)],
        }
        rows = {row["number"]: row for row in candidates(scan)}
        self.assertEqual({key for key, row in rows.items() if row["marked"]}, {"6", "7", "9"})
        self.assertIn("6表示什么", rows["6"]["text"])
        self.assertNotIn("42", rows["6"]["text"])
        self.assertNotIn("分数", rows["6"]["text"])
        self.assertEqual(rows["7"]["student_answer"], "B")
        self.assertEqual(rows["9"]["options"][1], {"label": "B", "text": "3/5大"})
        self.assertEqual(rows["9"]["marks"][0]["kind"], "deduction")
        self.assertEqual(rows[""]["status"], "unmatched")
        self.assertFalse(rows[""]["marked"])

    def test_visual_coordinates_and_strict_transport(self):
        remote = {"candidates": [visual_candidate()]}
        raw = {"status": "completed", "output": [{"type": "message", "content": [
            {"type": "output_text", "text": json.dumps(remote)}
        ]}]}
        config = ModelConfig("custom", "https://example.test/v1/responses", "test-model", "test-key", vision=True)
        with patch.object(client, "http_open", return_value=io.BytesIO(json.dumps(raw).encode())) as transport:
            result = client.extract(b"test-jpeg", [], config)
            request = json.loads(transport.call_args.args[0].data)
        self.assertTrue(request["text"]["format"]["strict"])
        self.assertFalse(request["store"])
        self.assertEqual(request["input"][0]["content"][1]["type"], "input_image")
        anchor = candidates({"lines": [line("12. 比较分数的大小。", .08, .25),
                                       line("13. 下题。", .08, .41)], "marks": []})
        original_box = anchor[0]["box"].copy()
        rows = merge_visual(anchor, result, box(0, .2, 1, .8))
        self.assertEqual(rows[0]["number"], "12")
        self.assertTrue(rows[0]["marked"])
        self.assertEqual(rows[0]["box"], original_box)
        self.assertEqual(rows[0]["student_answer"], "A")
        self.assertEqual(merge_visual([], result, box(0, .2, 1, .8))[0]["status"], "unmatched")

    def test_bad_record_fails_validation(self):
        spec = json.loads(client.SCHEMA.read_text())
        faulty = visual_candidate()
        faulty["student_name"] = "unexpected"
        with self.assertRaises(client.VisionError):
            client.check_schema({"candidates": [faulty]}, spec, spec)


if __name__ == "__main__":
    unittest.main()
