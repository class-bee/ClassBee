"""Synthetic records for the teacher's delivery preview."""

import json
from uuid import NAMESPACE_URL, uuid5

CLASSROOM = "五年级三班（交付演示）"
KEY = "delivery-demo-v1"
SCHEMA = """
CREATE TABLE IF NOT EXISTS delivery_demo_feedback (
    student_id INTEGER PRIMARY KEY REFERENCES students(id),
    date TEXT NOT NULL,
    message TEXT NOT NULL,
    next_step TEXT NOT NULL,
    status TEXT NOT NULL
);
"""

# The question numbers and normalized boxes match the bundled blank template.
QUESTIONS = (
    ("一", "6", .164, .276, "乘法的意义", "5 个 6 相加，可以写成什么乘法？这个算式中，6 表示什么？", (), "5×6＝30，6 表示份数。"),
    ("一", "7", .279, .394, "乘法口诀", "哪一个算式的结果是 42？", (("A", "6×7"), ("B", "7×7")), "B"),
    ("一", "8", .397, .514, "两位数的范围与差", "最小的两位数比最大的两位数小多少？请写出算式。", (), "99＋10＝109"),
    ("二", "9", .551, .664, "分数大小比较", "比较两个分数的大小。", (("A", "2/5 大"), ("B", "3/5 大")), "A"),
    ("二", "10", .667, .782, "整数混合运算", "计算：4 × (18 − 6) =", (), "4×18－6＝66"),
    ("二", "11", .785, .910, "小数加减法", "计算：3.5 + 2.8 =", (), "5.13"),
)

PRACTICES = (
    ("homework", "数学专项练习", "2026-11-26", 48),
    ("exam", "同题订正复测", "2026-12-03", 44),
)

CASES = {
    3: (3, "能读出分子和分母，比较时有时把大小方向写反。用分数条讲解后，能复述比较方法。",
        "父母共同照护", "孩子会说分母一样先比分子，回家做题时还会把大于号写反。",
        "用两组同分母分数口头比较，做完请孩子读一遍不等式。", "待复查"),
    7: (1, "能背乘法口诀，选择题里容易跳过逐项验证。口头说明每个选项的积时比较稳定。",
        "祖辈照护", "在家愿意口算，看到选项时习惯直接点答案。",
        "练习时每题说出所用的口诀，核对一周后再复查。", "跟进中"),
    12: (2, "能指出最大和最小的两位数，表达相差多少时有时用加法。",
         "父母共同照护", "画出两个数的位置后，能解释为什么要求相差多少。",
         "下次练习先将两个数标在数轴上，再写减法算式。", "已反馈"),
    18: (3, "能用分数条解释等份关系，独立书写比较符号时还需要检查。",
         "父母共同照护", "准备了两张大小相同的纸让孩子涂色，孩子能指出涂得更多的一张。",
         "把涂色结果写成分数和比较式，并读出完整句子。", "跟进中"),
    26: (4, "遇到带括号的式子，口算时有时先乘再减；圈出括号后能按顺序计算。",
         "祖辈照护", "孩子做练习会把括号里的算式先框出来，希望再练两道类似的题。",
         "安排两道括号顺序题，请学生逐步写出中间结果。", "待复查"),
    34: (5, "小数竖式能对齐小数点，十分位满十时偶尔遗漏进位。",
         "父母共同照护", "老师发来的进位步骤已经跟着练过，做完会用整数估算检查。",
         "继续用竖式完成一组需要进位的小数加法。", "已反馈"),
}

MODULI = ((5, (0, 2)), (7, (0, 2)), (5, (1,)), (5, (0, 2, 3)), (6, (0, 2)), (9, (4, 7)))


def encoded(value):
    return json.dumps(value, ensure_ascii=False)


def stable_id(*parts):
    return str(uuid5(NAMESPACE_URL, "/".join((KEY, *map(str, parts)))))


def items_for(number, questions, follow_up):
    result = []
    for i, (question, (modulus, residues)) in enumerate(zip(questions, MODULI)):
        case = CASES.get(number)
        had_error = number % modulus in residues or (case and case[0] == i)
        if had_error and (not follow_up or (number + i) % 3 == 0):
            answer = QUESTIONS[i][-1]
            result.append({"template_question_id": question["id"], "section": question["section"],
                           "number": question["number"], "text": question["text"], "topic": question["topic"],
                           "options": question["options"], "student_answer": answer, "box": None})
    return result


def install(db, blank):
    with db:
        db.execute("BEGIN IMMEDIATE")
        if db.execute("SELECT 1 FROM settings WHERE key = ?", (KEY,)).fetchone():
            return {"classroom": CLASSROOM}
        if db.execute("SELECT 1 FROM classrooms WHERE name = ?", (CLASSROOM,)).fetchone():
            raise ValueError("已有同名班级，请从班级名单核对班级名称。")
        db.execute("INSERT INTO classrooms(name, demo) VALUES (?, 1)", (CLASSROOM,))
        students = {}
        for number in range(1, 51):
            students[number] = db.execute("INSERT INTO students(name, number, classroom) VALUES (?, ?, ?)",
                                         (f"学生{number:02}", str(number), CLASSROOM)).lastrowid

        questions = [
            {"id": f"q{i}", "section": section, "number": number, "topic": topic, "text": text,
             "box": {"x": .11, "y": top, "w": .875, "h": bottom - top}, "page": 1,
             "options": [{"label": label, "text": value} for label, value in options]}
            for i, (section, number, top, bottom, topic, text, options, _) in enumerate(QUESTIONS, 1)
        ]
        for run, (source, title, date, submitted) in enumerate(PRACTICES):
            document = stable_id(source)
            db.execute("""INSERT INTO paper_documents(id, classroom, source, title, occurred_on, photo, photo_mime, questions)
                          VALUES (?, ?, ?, ?, ?, ?, 'image/png', ?)""",
                       (document, CLASSROOM, source, title, date, blank, encoded(questions)))
            for number in range(1, submitted + 1):
                record = stable_id(source, number)
                student = students[number]
                db.execute("""INSERT INTO records(id, student_id, source, title, note, date, items)
                              VALUES (?, ?, ?, ?, '', ?, ?)""",
                           (record, student, source, title, f"{date}T16:00:00+08:00",
                            encoded(items_for(number, questions, follow_up=bool(run)))))
                db.execute("INSERT INTO paper_submissions VALUES (?, ?, ?)", (document, student, record))

        for number, (_, observation, family, feedback, next_step, status) in CASES.items():
            student = students[number]
            lesson = {"occurred_on": "2026-12-01", "subject": "数学", "teacher_name": "演示教师"}
            db.executemany("""INSERT INTO records(id, student_id, source, title, note, date, items, details)
                              VALUES (?, ?, ?, ?, ?, ?, '[]', ?)""",
                           [(stable_id("lesson", number), student, "classroom", "课堂学习观察", observation,
                             "2026-12-01T10:00:00+08:00", encoded(lesson)),
                            (stable_id("family", number), student, "student", "家庭情况", "",
                             "2026-11-26T17:00:00+08:00", encoded({"family_tags": [family]}))])
            db.execute("INSERT INTO delivery_demo_feedback VALUES (?, ?, ?, ?, ?)",
                       (student, "2026-12-04", feedback, next_step, status))
        db.execute("INSERT INTO settings VALUES (?)", (KEY,))
    return {"classroom": CLASSROOM}


def preview(db):
    if not db.execute("SELECT 1 FROM settings WHERE key = ?", (KEY,)).fetchone():
        return None
    feedback = [dict(row) for row in db.execute(
        """SELECT f.* FROM delivery_demo_feedback f JOIN students s ON f.student_id = s.id
           WHERE s.classroom = ? ORDER BY s.id""", (CLASSROOM,))]
    return {"classroom": CLASSROOM, "feedback": feedback, "as_of": "2026-12-04",
            "practice_ids": [stable_id(source) for source, _, _, _ in PRACTICES]}
