import re
from unicodedata import normalize


FIELD = re.compile(r"姓名|学号")
NUMBER = re.compile(r"[1-9][0-9]{0,11}")
NAME = re.compile(r"[^\W\d_]+(?:[·.\-][^\W\d_]+)*[0-9]*")


def compact(text):
    return re.sub(r"\s+", "", normalize("NFKC", text)).replace("•", "·")


def value(text, kind):
    text = text.strip(":_—-")
    if kind == "学号":
        return text if NUMBER.fullmatch(text) else ""
    return text if 2 <= len(text) <= 24 and NAME.fullmatch(text) and text not in ("姓名", "学号") else ""


def header_fields(lines):
    header = []
    for line in lines:
        box = line["box"]
        if (box["x"] >= 0.06 and box["y"] < 0.22 and box["y"] + box["h"] <= 0.25
                and box["w"] >= box["h"] * 0.7 and line.get("confidence", 1) >= 0.6):
            header.append((compact(line["text"]), box))
    fields = {"姓名": set(), "学号": set()}
    for text, box in header:
        labels = list(FIELD.finditer(text))
        for index, label in enumerate(labels):
            kind = label.group()
            end = labels[index + 1].start() if index + 1 < len(labels) else len(text)
            written = text[label.end():end]
            found = value(written, kind)
            if not written.strip(":_—-") and index == len(labels) - 1:
                # Vision sometimes returns the printed label and handwriting as separate boxes.
                right = box["x"] + box["w"]
                center = box["y"] + box["h"] / 2
                adjacent = []
                for other_text, other_box in header:
                    gap = other_box["x"] - right
                    other_center = other_box["y"] + other_box["h"] / 2
                    if -0.008 <= gap <= 0.18 and abs(other_center - center) <= max(box["h"], other_box["h"]) * 0.55:
                        adjacent.append((gap, other_text))
                if adjacent:
                    found = value(min(adjacent)[1], kind)
            if found:
                fields[kind].add(found)
    return fields


def identify(lines, roster):
    fields = header_fields(lines)
    names, numbers = fields["姓名"], fields["学号"]
    name = next(iter(names)) if len(names) == 1 else ""
    number = next(iter(numbers)) if len(numbers) == 1 else ""
    result = {"name": name, "number": number, "student_id": None, "status": "unreadable"}
    if len(names) > 1 or len(numbers) > 1:
        return {**result, "status": "conflict"}
    if not name or not number:
        return result
    matches = [student for student in roster if compact(student["number"]) == number]
    if len(matches) != 1:
        return {**result, "status": "not_found"}
    if compact(matches[0]["name"]) != name:
        return {**result, "status": "conflict"}
    return {**result, "student_id": matches[0]["id"], "status": "matched"}
