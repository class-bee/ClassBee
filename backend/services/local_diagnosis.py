import re
from fractions import Fraction

PAIR = re.compile(r"(\d+)\s*[个组份]\s*(\d+)\s*相加")
ADD_RELATION = re.compile(r"(\d+)\s*[^，,。?？]{0,5}[，,][^，,。?？]{1,20}比[^，,。?？]{1,20}([多少])\s*(\d+)")
TWO_STEP = re.compile(r"有\s*(\d+)\s*箱[^，,。?？]*[，,]\s*每箱\s*(\d+)[^，,。?？]*[，,]\s*卖出\s*(\d+)[^。?？]*还剩")
EXPRESSIONS = re.compile(r"算式的?结果是\s*(\d+)")
PRODUCT = re.compile(r"^\s*(\d+)\s*[×xX*]\s*(\d+)\s*$")
TIMES = r"\times"


def math(expression):
    return "\\(" + str(expression) + "\\)"


def variant(stem, answer, *steps):
    return {"stem": stem, "answer": answer, "solution_steps": list(steps)}


def confirmed_wrong(answer, expected, inference):
    numbers = re.findall(r"(?<![\d./])-?\d+(?:\.\d+)?(?![\d./])", answer)
    if numbers and Fraction(numbers[-1]) != expected:
        return [{"inference": inference, "evidence": "学生原答：" + answer}]
    return []


def relationship(stem, answer, _):
    match = ADD_RELATION.search(stem)
    if not match:
        return None
    base, relation, delta = int(match[1]), match[2], int(match[3])
    operator = "+" if relation == "多" else "-"
    result = base + delta if relation == "多" else base - delta
    steps = [f"以已知的 {base} 为基准。所求量比基准{relation} {delta}，用{'加法' if relation == '多' else '减法'}。",
             f"列式 {math(f'{base}{operator}{delta}={result}')}。"]
    practice = variant(f"图书角有 24 本科技书，故事书比科技书{relation} 7 本。故事书有多少本？",
                       "31 本" if relation == "多" else "17 本",
                       f"用科技书的本数作基准，列式 {math(f'24{operator}7')}。")
    return steps, practice, confirmed_wrong(answer, result, "可能把「比……多／少」的数量关系用反。")


def remainder(stem, answer, _):
    match = TWO_STEP.search(stem)
    if not match:
        return None
    boxes, per_box, sold = map(int, match.groups())
    total = boxes * per_box
    result = total - sold
    steps = [f"先算原有数量 {math(f'{boxes} {TIMES} {per_box}={total}')}。",
             f"用原有数量减去卖出的部分 {math(f'{total}-{sold}={result}')}。"]
    practice = variant("有 5 箱橙子，每箱 12 个，卖出 18 个，还剩多少个？", "42 个",
                       f"先算总数 {math(f'5 {TIMES} 12=60')}，再减掉卖出的数量 {math('60-18=42')}。")
    return steps, practice, confirmed_wrong(answer, result, "可能算出了总数，但第二步对卖出数量的处理有误。")


def repeated(stem, answer, _):
    match = PAIR.search(stem)
    if not match:
        return None
    count, each = map(int, match.groups())
    steps = [f"{count} 是相同加数出现的次数，{each} 是每一份的数量。",
             f"可写成 {math(f'{each} {TIMES} {count}={each * count}')}。"]
    practice = variant("4 个 8 相加可以写成什么乘法算式？两个因数分别表示什么？",
                       f"{math(f'8 {TIMES} 4=32')}。8 表示每份数量，4 表示份数。",
                       "先找相同的加数 8，再数出它重复出现 4 次。")
    is_swapped = re.search(rf"{each}\s*表示\s*份数", answer) and count != each
    hypotheses = ([{"inference": "可能混淆了每份数量和份数。", "evidence": "学生原答：" + answer}]
                  if is_swapped else [])
    return steps, practice, hypotheses


def product(stem, answer, options):
    match = EXPRESSIONS.search(stem)
    if not match:
        return None
    target = int(match[1])
    entries = [(option, PRODUCT.match(option["text"])) for option in options]
    if not entries or not all(entry[1] for entry in entries):
        return None
    solved = [(option, int(match[1])*int(match[2])) for option, match in entries]
    hits = [option for option, result in solved if result == target]
    if len(hits) != 1:
        return None
    steps = ["分别用乘法口诀核对各选项的积。"]
    steps.extend(f"{option['label']} 的积是 {math(value)}。" for option, value in solved)
    steps.append(f"结果为 {target} 的选项是 {hits[0]['label']}。")
    selected = next((option for option, result in solved if option["label"] == answer.strip().upper()), None)
    hypotheses = ([{"inference": "可能选择前没有用口诀核对积。", "evidence": f"学生选了 {selected['label']}，该项的积不是 {target}。"}]
                  if selected and selected != hits[0] else [])
    practice = variant("写出一道积是 56 的乘法算式。", math("7 \\times 8=56"),
                       "用乘法口诀找两个积为 56 的因数。")
    return steps, practice, hypotheses


def fractions(stem, answer, options):
    if "分数" not in stem:
        return None
    display = stem + " " + " ".join(option["text"] for option in options)
    numbers = [(int(a), int(b)) for a, b in re.findall(r"(\d+)\s*/\s*(\d+)", display)]
    numbers += [(int(a), int(b)) for a, b in re.findall(r"\\frac\{(\d+)\}\{(\d+)\}", display)]
    pairs = list(dict.fromkeys(pair for pair in numbers if pair[1]))
    if len(pairs) != 2 or pairs[0][1] != pairs[1][1]:
        return None
    steps = [f"两个分数的分母都是 {pairs[0][1]}，直接比较分子。",
             f"分子 {pairs[0][0]} {'大于' if pairs[0][0] > pairs[1][0] else '小于'} {pairs[1][0]}，分子较大对应的分数较大。"]
    lower, upper = r"\frac{3}{7}", r"\frac{5}{7}"
    practice = variant(f"比较 {math(lower)} 和 {math(upper)} 的大小。",
                       math(lower + "<" + upper), "分母相同，比较分子 3 和 5。")
    hypotheses = []
    chosen = next((option for option in options if option["label"] == answer.strip().upper()), None)
    if chosen:
        picked = re.search(r"(\d+)\s*/\s*(\d+)", chosen["text"])
        if picked and int(picked[2]) and Fraction(int(picked[1]), int(picked[2])) < max(Fraction(*p) for p in pairs):
            hypotheses = [{"inference": "可能把同分母分数的比较方向记反。",
                           "evidence": f"学生选了 {chosen['label']}（{chosen['text']}）。"}]
    return steps, practice, hypotheses


def diagnose(item):
    conditions = item.get("visual_conditions", "")
    if conditions and item["topic"] in {"数数与写数", "按顺序填数"}:
        if item["topic"] == "数数与写数":
            steps = ["逐组观察，给每个数过的物体做一个标记，避免漏数或重复数。",
                     "把数到的最后一个数填到对应图组下方，再从另一个方向复数一遍。"]
            exercise = variant("桌上摆着 ● ● ● ● ● ●。数一数，一共有几个圆？",
                               "6 个。", "从左到右逐个数，每个圆只数一次。")
        else:
            steps = ["先看一行中已经印出的数字，判断从左到右是顺数还是倒数。",
                     "按相邻数逐格填写，再从另一端检查整行。"]
            exercise = variant("按顺序填数。9、□、7、□、5。", "8、6。", "从左到右倒数，每格比前一格少 1。")
        return {"question_id": item["question_id"], "knowledge_points": [item["topic"]],
                "error_hypotheses": [], "solution_steps": steps, "variant": exercise}
    for handler in (remainder, relationship, repeated, product, fractions):
        result = handler(item["stem"], item["student_answer"], item["options"])
        if result:
            steps, exercise, hypotheses = result
            return {"question_id": item["question_id"], "knowledge_points": [item["topic"]],
                    "error_hypotheses": hypotheses, "solution_steps": steps, "variant": exercise}
    return None
