from datetime import date
import json
import re
import subprocess

SUBJECTS = ("语文", "数学", "英语", "科学", "美术", "体育", "音乐")
FAMILY_TAGS = {
    "父母外出务工": r"(父母|双亲|爸妈|家长).{0,6}(外出|在外|外地|务工|打工)",
    "父亲外出务工": r"(父亲|爸爸).{0,6}(外出|在外|外地|务工|打工)",
    "母亲外出务工": r"(母亲|妈妈).{0,6}(外出|在外|外地|务工|打工)",
    "单亲家庭": r"单亲",
    "祖辈照护": r"祖辈照|隔代照|爷爷奶奶带|外公外婆带|由.{0,6}(爷爷|奶奶|外公|外婆).{0,4}(照[顾看护]|抚养|带)",
    "与祖辈同住": r"与祖辈同住|和.{0,6}(爷爷|奶奶|外公|外婆).{0,5}(同住|一起住)",
    "寄住亲属家": r"寄住亲属家|住在.{0,5}(叔叔|阿姨|姑姑|舅舅)家",
    "父母共同照护": r"共同照护|父母共同照[顾看]",
}
SEPARATOR = re.compile(r"[、，,；;\n]+")
UNSAFE_TAG = re.compile(r"[。！？!?#：:0-9\n\r]")


def clean_tags(values):
    if not isinstance(values, list) or len(values) > 8:
        raise ValueError("最多保存 8 个家庭情况主题词。")
    tags = []
    for value in values:
        if not isinstance(value, str):
            raise ValueError("请填写简短的家庭情况主题词。")
        tag = value.strip()
        if not tag or len(tag) > 16 or UNSAFE_TAG.search(tag) or SEPARATOR.search(tag):
            raise ValueError("每个主题词限 16 字，请去掉姓名、数字和完整句子。")
        if tag not in tags:
            tags.append(tag)
    return tags


def extract_tags(text, helper=None):
    if not isinstance(text, str) or not 0 < len(text.strip()) <= 240:
        raise ValueError("请填写 240 字以内的家庭情况描述或主题词。")
    if helper:
        try:
            result = subprocess.run([str(helper), "family-tags"], input=text, text=True,
                                    capture_output=True, check=True, timeout=18)
            tags = clean_tags(json.loads(result.stdout)["tags"])
            if tags:
                return {"tags": tags, "engine": "端侧 AI"}
        except (OSError, subprocess.SubprocessError, ValueError, KeyError, TypeError):
            pass
    matches = [tag for tag, pattern in FAMILY_TAGS.items() if re.search(pattern, text)]
    return {"tags": matches, "engine": "本机词表"}


def record_details(source, payload):
    if source == "student":
        tags = clean_tags(payload.get("family_tags", []))
        if not tags:
            raise ValueError("请至少确认一个家庭情况主题词。")
        return {"family_tags": tags}
    if source != "classroom":
        return {}
    subject = payload.get("subject")
    if subject not in SUBJECTS:
        raise ValueError("请选择课节。")
    value = payload.get("occurred_on")
    try:
        occurred = date.fromisoformat(value)
    except (TypeError, ValueError):
        raise ValueError("请选择实际发生日期。")
    if occurred > date.today():
        raise ValueError("发生日期不能晚于今天。")
    teacher = payload.get("teacher_name")
    if not isinstance(teacher, str) or not teacher.strip() or len(teacher.strip()) > 32:
        raise ValueError("请填写任课老师姓名（最多 32 字）。")
    return {"occurred_on": occurred.isoformat(), "subject": subject, "teacher_name": teacher.strip()}
