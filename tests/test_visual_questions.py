import unittest

from backend.services.extraction import candidates, section_headers
from backend.services.template_matching import match_to_template
from backend.services.visual_questions import describe_sequences, rectangle


def line(text, left, top, right, bottom):
    return {"text": text, "box": rectangle(left, top, right, bottom)}


def scan_example():
    scan = {
        "lines": [line("1. 看图写数", .12, .12, .43, .15), line("考号", .02, .24, .055, .28),
                  line("22. 按顺序填数", .10, .43, .65, .46), line("(1)", .10, .50, .13, .54),
                  line("2)10", .54, .50, .62, .54), line("3. 长方形的周长", .12, .64, .5, .67)],
        "horizontal": [], "vertical": [], "ink": [], "marks": [], "numbers": [],
    }
    def frame(left, right, top, bottom, divisions):
        scan["horizontal"].extend(rectangle(left, y, right, y + .002) for y in (top, bottom))
        scan["vertical"].extend(rectangle(x-.001, top, x+.001, bottom) for x in divisions)

    for left in (.15, .35, .55, .75):
        frame(left, left + .14, .20, .31, [left, left + .14])
        scan["ink"].append(rectangle(left + .03, .23, left + .09, .28))
    frame(.15, .51, .49, .57, [.15, .27, .39, .51])
    frame(.55, .91, .49, .57, [.55, .67, .79, .91])
    scan["numbers"] = [line(value, x, .509, x + .02, .549)
                       for value, x in (("1", .19), ("3", .43), ("10", .59), ("8", .83))]
    return scan


class VisualQuestionTests(unittest.TestCase):
    def test_special_section_titles_only_match_at_start_as_a_separate_word(self):
        titles = ("附加题", "拓展题", "思维拓展", "智慧屋", "聪明屋", "挑战题", "能力提升", "选做题", "动脑筋", "益智乐园")
        for title in titles:
            for suffix in ("", "。（共10分）", "（10分）", "：请作答"):
                with self.subTest(title=title, suffix=suffix):
                    self.assertEqual(section_headers([line(title + suffix, .43, .8, .58, .824)]), {0: title})
        ordinary = [line(text, .12, .74, .46, .76) for text in ("完成本页附加题。", "附加题中的数量关系")]
        self.assertEqual(section_headers(ordinary), {})

    def test_numbered_special_section_stops_previous_question(self):
        scan = {"lines": [line("八、解决问题", .11, .41, .32, .44),
                            line("4. 计算这一组数据。", .12, .51, .50, .54),
                            line("附加题。（共10分）", .12, .64, .48, .67),
                            line("1. 补全等式。", .12, .70, .46, .73),
                            line("2. 写出理由。", .12, .79, .51, .82),
                            line("4/6", .48, .95, .52, .969)],
                "marks": []}
        rows = candidates(scan)
        self.assertEqual([(q["section"], q["number"]) for q in rows], [("八", "4"), ("附加题", "1"), ("附加题", "2")])
        self.assertAlmostEqual(rows[0]["box"]["y"] + rows[0]["box"]["h"], .637)
        self.assertAlmostEqual(rows[-1]["box"]["y"] + rows[-1]["box"]["h"], .947)
        self.assertNotIn("附加题", rows[0]["text"])
        self.assertNotIn("4/6", rows[-1]["text"])

    def test_unnumbered_special_section_uses_fallback_and_excludes_footer(self):
        for footer in ("— 4 —", "- 4 -", "一4一", "第4页", "４／６"):
            with self.subTest(footer=footer):
                scan = {"lines": [line("八、解决问题", .11, .41, .32, .44),
                                    line("4. 算出长度。", .12, .51, .46, .54),
                                    line("附加题（共10分）", .12, .65, .46, .68),
                                    line("写出图形占总体的分数。", .12, .70, .51, .73),
                                    line("4/6", .47, .79, .52, .81),
                                    line("1/2", .79, .912, .84, .935),
                                    line(footer, .46, .957, .54, .974)], "marks": []}
                previous, bonus = candidates(scan)
                self.assertEqual((bonus["number"], bonus["section"]), ("附加题", "附加题"))
                self.assertAlmostEqual(previous["box"]["y"] + previous["box"]["h"], .647)
                self.assertAlmostEqual(bonus["box"]["y"] + bonus["box"]["h"], .954)
                self.assertIn("4/6", bonus["text"])
                self.assertIn("1/2", bonus["text"])
                self.assertNotIn(footer, bonus["text"])

    def test_pictures_with_isolated_numbers_and_two_numbers_in_one_row(self):
        lines = [
            line("看图列式专项练习", .26, .055, .67, .088),
            line("1.", .12, .16, .142, .177), line("2.", .60, .159, .625, .180),
            line("3. 树上还有几只鸟？", .121, .31, .45, .33),
            line("4．", .122, .44, .146, .460),
            line("5", .119, .57, .143, .592),
            line("6.", .12, .71, .145, .732),
        ]
        ink = [rectangle(.18, y, .42, min(y + .06, .9)) for y in (.19, .46, .59, .74)]
        ink.append(rectangle(.64, .19, .88, .26))
        rows = candidates({"lines": lines, "marks": [], "ink": ink})
        self.assertEqual([(r["number"], r.get("number_end"), r["section"]) for r in rows],
                         [("1", "2", ""), ("3", None, ""), ("4", None, ""), ("5", None, ""), ("6", None, "")])
        self.assertTrue(all(not r["boundary_review"] for r in rows))
        self.assertEqual(rows[0]["visual_type"], "picture")
        self.assertEqual(rows[0]["text"], "参见原题截图。")
        self.assertGreater(rows[0]["box"]["x"] + rows[0]["box"]["w"], .88)

    def test_unnumbered_nonempty_sections_become_whole_questions(self):
        scan = {"lines": [line("五、空白区", .11, .15, .32, .179),
                            line("六、按要求涂颜色", .11, .33, .34, .36),
                            line("把涂好颜色的图形圈起来。", .13, .42, .64, .44),
                            line("七、帮玩具找位置", .12, .54, .40, .57),
                            line("第1页", .42, .88, .50, .90)],
                "marks": [], "ink": [rectangle(.19, .62, .79, .79)]}
        rows = candidates(scan)
        self.assertEqual([(r["section"], r["number"]) for r in rows], [("六", "六"), ("七", "七")])
        self.assertIn("涂好颜色", rows[0]["text"])
        self.assertEqual(rows[1]["text"], "帮玩具找位置")
        self.assertEqual(rows[1]["visual_type"], "picture")
        self.assertAlmostEqual(rows[0]["box"]["y"] + rows[0]["box"]["h"], .537)
        self.assertAlmostEqual(rows[1]["box"]["y"] + rows[1]["box"]["h"], .877)

    def test_whitespace_moves_both_edges_above_early_picture_and_keeps_header_hard(self):
        lines = [line("一、看图列式", .11, .10, .34, .123), line("6.", .122, .24, .145, .259),
                 line("答：24", .177, .390, .223, .418), line("?人", .57, .47, .62, .483),
                 line("7.", .12, .56, .144, .575),
                 line("二、选择题", .105, .76, .35, .786), line("1. 选择答案", .12, .81, .41, .83)]
        ink = [rectangle(.18, .267, .50, .392), rectangle(.38, .491, .80, .68)]
        coverage = [[150] * 32 for _ in range(1000)]
        coverage[424:466] = [[800] * 3 + [0] * 29 for _ in range(42)]
        scan = {"lines": lines, "marks": [{"kind": "cross", "box": rectangle(.71, .497, .735, .519)}],
                "ink": ink, "row_ink": coverage}
        rows = candidates(scan)
        first, bus, choice = rows
        edge = bus["box"]["y"]
        self.assertGreater(edge, .418)
        self.assertLess(edge, .47)
        self.assertLess(first["box"]["y"] + first["box"]["h"], edge)
        self.assertIn("?人", bus["text"])
        self.assertFalse(first["marked"])
        self.assertTrue(bus["marked"])
        self.assertEqual(choice["section"], "二")
        self.assertAlmostEqual(bus["box"]["y"] + bus["box"]["h"], .757)

    def test_no_clear_gap_retains_boundary_and_requests_review(self):
        scan = {"lines": [line("6.", .11, .32, .13, .34), line("7.", .11, .56, .13, .58)],
                "marks": [], "ink": [rectangle(.38, .48, .85, .67)],
                "row_ink": [[130] * 8 for _ in range(700)]}
        first, second = candidates(scan)
        self.assertAlmostEqual(second["box"]["y"], .56)
        self.assertTrue(first["whitespace_review"])

    def test_keeps_picture_groups_and_number_cells_with_parent_question(self):
        rows = candidates(scan_example())
        self.assertEqual([q["number"] for q in rows], ["1", "2", "3"])
        picture, sequence, _ = rows
        self.assertEqual(picture["text"], "看图写数")
        self.assertEqual(picture["topic"], "数数与写数")
        self.assertEqual(picture["visual_description"].count("个物体"), 4)
        self.assertGreater(picture["box"]["x"] + picture["box"]["w"], .89)
        describe_sequences(sequence)
        self.assertEqual(sequence["visual_description"], "第 1 行：1、□、3\n第 2 行：10、□、8")
        self.assertNotIn("parts", picture)
        self.assertNotIn("parts", sequence)
        self.assertEqual(picture["box"]["x"], sequence["box"]["x"])

    def test_multiple_marks_resolve_to_one_whole_original(self):
        scan = scan_example()
        originals = candidates(scan)
        for index, row in enumerate(originals, 1):
            describe_sequences(row)
            row["id"] = f"q{index}"
        scan["marks"] = [{"kind": "cross", "box": rectangle(.60, .32, .62, .34)},
                         {"kind": "cross", "box": rectangle(.38, .16, .40, .18)},
                         {"kind": "cross", "box": rectangle(.86, .51, .88, .54)},
                         {"kind": "cross", "box": rectangle(.01, .51, .03, .54)}]
        results, aligned = match_to_template(originals, candidates(scan))
        self.assertTrue(aligned)
        self.assertEqual([(r["number"], len(r["marks"])) for r in results if r["marked"]], [("1", 2), ("2", 1)])
        self.assertEqual([row["status"] for row in results if not row["number"]], ["unmatched"])

    def test_section_heading_is_hard_boundary_and_restarted_numbers_keep_their_section(self):
        sheet = scan_example()
        sheet["lines"] = [line("2026秋数学测试卷", .35, .02, .7, .043),
                          line("1. 题号和得分", .10, .065, .43, .08),
                          line("一、填一填", .105, .09, .35, .111),
                          *[line(f"{i}. 第{i}题正文", .114, y, .37, y + .014)
                            for i, y in enumerate((.13, .22, .31, .40, .49, .58), 1)],
                          line("学校", .028, .32, .047, .54),
                          line("4.5", .13, .33, .16, .345),
                          line("(1) 看图", .18, .16, .28, .18),
                          line("（2）右侧方格", .54, .245, .70, .265),
                          line("右侧的完整题干", .70, .525, .97, .542),
                          line("二、选择题", .12, .65, .36, .674),
                          line("1. 选择正确答案。", .113, .69, .42, .71),
                          line("B. 右侧选择项", .80, .725, .97, .749),
                          line("2. 选择正确图形。", .115, .81, .40, .832)]
        sheet["marks"] = [{"kind": "cross", "box": rectangle(.8, .652, .82, .67)}]
        rows = candidates(sheet)
        numbered = [row for row in rows if row["number"]]
        self.assertEqual([(q["section"], q["number"]) for q in numbered],
                         [("一", str(i)) for i in range(1, 7)] + [("二", "1"), ("二", "2")])
        self.assertTrue(all(q["box"]["x"] > .09 and q["box"]["x"] + q["box"]["w"] > .98 for q in numbered))
        self.assertIn("右侧的完整题干", numbered[4]["text"])
        self.assertNotIn("学校", " ".join(q["text"] for q in numbered))
        self.assertLess(numbered[5]["box"]["y"] + numbered[5]["box"]["h"], .65)
        self.assertEqual(numbered[6]["options"], [{"label": "B", "text": "右侧选择项"}])
        self.assertTrue(all(not q["marked"] for q in numbered))
        self.assertTrue(any(q["status"] == "unmatched" for q in rows))
