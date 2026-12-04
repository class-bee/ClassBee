import re
import unicodedata

TOPICS = {
    "数数与写数": (("看图写数", "数一数.*(?:写|填)"), "每数一个物体就做一次标记，再把最后数到的数写下来。"),
    "按顺序填数": (("按顺序填数", "按规律填数", "找规律.*填数"), "先比较相邻的已知数，判断顺数或倒数，再逐格核对。"),
    "两位数的范围与差": (("最小的两位数.+最大的两位数", "两位数.+相差"),
                       "先写出最小和最大的两位数，再用较大数减较小数。"),
    "应用题数量关系": (("比.+多", "比.+少", "相差", "一共多少"),
                   "用线段图画出两组数量，标出已知量和未知量，再让学生说出为什么用加法或减法。"),
    "两步应用题": (("每箱.+卖出.+还剩", "每.+还剩", "先.+再.+多少", "平均每.+还剩"),
                 "先写出中间量和单位，再用它完成第二步，最后口述两步分别求了什么。"),
    "整数混合运算": (("运算顺序", r"[×÷xX]\s*[(（]", "[(（].*?[+−-].*?[)）].*?[×÷]"),
                    "圈出先算的部分，逐行写出运算结果，再用一道同结构题核对。"),
    "小数加减法": (("小数", "[0-9]+[.][0-9]+.*[+−-]"),
                  "先对齐小数点再列竖式，用估算检查得数范围。"),
    "分数大小比较": (("分数.+大小", "比较.+分数", "[0-9]+/[0-9]+.*[0-9]+/[0-9]+"),
                    "借助同样大小的长方形涂色，解释同分母分数的比较方法。"),
    "长方形周长": (("长方形.+周长", "周长"),
                  "在图上描出四条边，再写出四边长度之和。"),
    "长方形面积": (("长方形.+面积", "面积"),
                  "用方格图数每行和总行数，对比周长和面积的单位。"),
    "乘法的意义": (("相加.+乘法", "乘法.+表示什么", "几个.+相加"),
                 "画出同样大小的几组，分别说出每组数量和组数，再写乘法算式。"),
    "乘法口诀": (("算式.+结果.*[×]", "乘法口诀"),
                 "把算式和对应的口诀配对，再用交换因数的题目检验。"),
    "乘除法的选择": (("每份", "平均分", "每箱", "倍", "乘法", "除法"),
                    "区分每份数、份数和总数，先说清要找的是哪一个量，再列式。"),
}
SOURCES = {"homework": "作业批改", "exam": "考试上传", "student": "学生情况", "classroom": "上课表现"}


def topic_for(text):
    normalized = unicodedata.normalize("NFKC", text)
    for topic, (patterns, _) in TOPICS.items():
        if any(re.search(pattern, normalized) for pattern in patterns):
            return topic
    return ""


def summarize(records, roster_size):
    buckets = {}
    for record in records:
        for item in record["items"]:
            topic = item["topic"]
            bucket = buckets.setdefault(topic, {"topic": topic, "count": 0, "records": set(), "students": set()})
            bucket["count"] += 1
            bucket["records"].add(record["id"])
            bucket["students"].add(record["student_id"])
    ranks = sorted(
        ({"topic": bucket["topic"], "count": bucket["count"], "record_count": len(bucket["records"]),
          "students": len(bucket["students"]), "student_ids": sorted(bucket["students"]),
          "share": (100 * len(bucket["students"]) + roster_size // 2) // max(1, roster_size),
          "advice": TOPICS.get(bucket["topic"], ((), "选取一道同类题，请学生口述思路，再用一道变式题验证。"))[1]}
         for bucket in buckets.values()),
        key=lambda row: (-row["students"], -row["count"], row["topic"]),
    )
    return ranks


def rule_report(ranks, scope):
    if not ranks:
        return "当前没有可用于分析的知识点。归档已确认的错题后即可生成学情分析。"
    first = ranks[0]
    if scope == "class":
        evidence = f'「{first["topic"]}」涉及 {first["students"]} 名学生，共记录 {first["count"]} 道错题。'
    elif first["record_count"] > 1:
        evidence = f'「{first["topic"]}」在 {first["record_count"]} 条记录中重复出现，共 {first["count"]} 道错题。'
    else:
        evidence = f'近期错题中出现「{first["topic"]}」（{first["count"]} 道），可安排一次同类练习核对掌握情况。'
    return f'{evidence}{first["advice"]}'
