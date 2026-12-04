import re
from math import ceil, floor
from statistics import median
import unicodedata

from learning import topic_for

NUMBER = re.compile(r"^(?:(?P<flag>[xX×✗✘√✓✔])\s*)?(?:第\s*(?P<full>[0-9]{1,3})\s*题\s*[:.、]?|(?P<plain>[0-9]{1,3})\s*(?:\.(?!\d)|[、。:]))\s*(?P<stem>.*)")
JOINED_NUMBER = re.compile(r"^(?P<number>[0-9]{1,3})\.(?P<stem>\d.*[\u4e00-\u9fff].*)$")
BARE_NUMBER = re.compile(r"[0-9]{1,2}")
ANSWER = re.compile(r"^(?:学生(?:答案|作答)|作答|答案|答|解)\s*[:：]\s*(.*)")
OPTION = re.compile(r"(?<![A-Za-z0-9])([A-H])\s*[.、。):：]\s*")
FOOTER = re.compile(r"^(?:第\s*\d+\s*页(?:\s*[/，,]?\s*共\s*\d+\s*页)?|共\s*\d+\s*页|班小秘.*试卷|试卷结束)$")
# OCR can transcribe the horizontal strokes around a page number as 一.
CENTERED_PAGE_NUMBER = re.compile(r"(?:[-−‐‑‒–—―一]\s*\d+\s*[-−‐‑‒–—―一]|\d+\s*/\s*\d+)")
SYMBOL = re.compile(r"^[xX×✗✘√✓✔]$")
DEDUCTION = re.compile(r"^\s*[−－-]\s*\d+(?:[.．]\d+)?\s*(?:分)?\s*$")
CROSSES = "xX×✗✘"
TICKS = "√✓✔"
POSITIVE = {"cross", "slash", "deduction"}
PICTURE = re.compile(r"看图|据图|如图|[上下左右]图|下列图形|下面的图|数一数|圈一圈|连一连|涂一涂|图[中示]")
SEQUENCE = re.compile(r"按(?:顺序|规律)|找规律|接着(?:画|填|写)|数列|补全表格")
SECTION = re.compile(r"^([一二三四五六七八九十]+)\s*[、.,:，]\s*(.*)")
SPECIAL_SECTION = re.compile(
    r"^(附加题|拓展题|思维拓展|智慧屋|聪明屋|挑战题|能力提升|选做题|动脑筋|益智乐园)(?=$|\W)"
)
SECTION_WITHOUT_NUMBER = re.compile(r"^[、.]\s*(?:填一填|填空题|选择题|判断题|计算题|应用题|解决问题|看图|连线|操作题)")
SECTION_NUMBERS = ("一", "二", "三", "四", "五", "六", "七", "八", "九", "十")
MARGIN_WORD = re.compile(r"密封|装订|准考证|考号|学校|班级|姓名|座位号|^[考号校]$")
PAGE_HEADER = re.compile(r"^(?:题号\s*得?分?|得分|总分|满分|建议用时|考试时间)(?:\W|$|\d)")
BODY_RIGHT = .995
BOUNDARY_GAP = .003


def visual_type(stem):
    if SEQUENCE.search(stem) and PICTURE.search(stem):
        return "mixed"
    if SEQUENCE.search(stem):
        return "sequence"
    if PICTURE.search(stem):
        return "picture"
    return "text"


def normalize(text):
    return unicodedata.normalize("NFKC", text).strip()


def bounds(box):
    return box["x"] + box["w"], box["y"] + box["h"]


def center(box):
    return box["x"] + box["w"] / 2, box["y"] + box["h"] / 2


def union(boxes):
    x = min(box["x"] for box in boxes)
    y = min(box["y"] for box in boxes)
    right = max(bounds(box)[0] for box in boxes)
    bottom = max(bounds(box)[1] for box in boxes)
    return {"x": x, "y": y, "w": right - x, "h": bottom - y}


def intersection(first, second):
    ar, ab = bounds(first)
    br, bb = bounds(second)
    return max(0, min(ar, br) - max(first["x"], second["x"])) * max(0, min(ab, bb) - max(first["y"], second["y"]))


def binding_text(text, box):
    return box["x"] < .12 and (MARGIN_WORD.search(text) or (box["h"] >= .065 and box["h"] >= 2 * box["w"]))


def is_footer(text, box):
    x, y = center(box)
    return bool(FOOTER.fullmatch(text) or
                (y >= .88 and .38 <= x <= .62 and box["w"] <= .23 and CENTERED_PAGE_NUMBER.fullmatch(text)))


def section_headers(lines):
    headers = {}
    section = ""
    for index, line in enumerate(lines):
        text = normalize(line["text"])
        box = line["box"]
        if binding_text(text, box):
            continue
        special = SPECIAL_SECTION.match(text)
        if special and (box["x"] <= .40 or .38 <= center(box)[0] <= .62):
            headers[index] = special[1]
            continue
        if box["x"] > .40:
            continue
        heading = SECTION.match(text)
        if heading:
            section = heading[1]
        elif SECTION_WITHOUT_NUMBER.match(text):
            next_section = SECTION_NUMBERS.index(section) + 1 if section in SECTION_NUMBERS else 0
            section = SECTION_NUMBERS[next_section] if next_section < len(SECTION_NUMBERS) else ""
        else:
            continue
        headers[index] = section
    return headers


def heading_lane(anchors):
    if len(anchors) < 2:
        return anchors
    # Fit one left-aligned sequence of headings, allowing the left edge to lean in a phone photo.
    positions = [(a["box"]["x"], a["box"]["y"]) for a in anchors]
    lanes = [(x, 0) for x, _ in positions]
    for i, (x, y) in enumerate(positions):
        for px, py in positions[i+1:]:
            if abs(px - x) <= .12:
                lanes.append(((px + x) / 2, 0))
            if py - y < .22:
                continue
            slope = (px - x) / (py - y)
            if abs(slope) <= .26:
                lanes.append((x - slope * y, slope))
    def support(lane):
        start, slope = lane
        members = [anchor for anchor, (x, y) in zip(anchors, positions) if abs(x - start - slope*y) <= .060]
        return members, (len(members), -start - slope * .5, -abs(slope))
    return max((support(lane) for lane in lanes), key=lambda candidate: candidate[1])[0]


def same_heading_row(left, right):
    return (left["section"] == right["section"] and right["box"]["x"] - left["box"]["x"] >= .13
            and abs(center(right["box"])[1] - center(left["box"])[1])
            <= min(.018, max(.018, left["box"]["h"], right["box"]["h"]) * .65))


def question_heads(lines, headers):
    anchors = []
    section = ""
    first = next((index for index, label in headers.items() if label == "一"), -1)
    for index, line in enumerate(lines):
        if index in headers:
            section = headers[index]
            continue
        text = normalize(line["text"])
        box = line["box"]
        if index < first or binding_text(text, box) or is_footer(text, box):
            continue
        found = NUMBER.match(text)
        joined = JOINED_NUMBER.match(text) if not found else None
        bare = not found and not joined and BARE_NUMBER.fullmatch(text)
        if found:
            number, stem = found["full"] or found["plain"], found["stem"]
        elif joined:
            number, stem = joined["number"], joined["stem"]
        elif bare:
            number, stem = text, ""
        else:
            continue
        anchors.append({"id": index, "number": number, "stem": stem, "joined": bool(joined), "bare": bool(bare),
                        "box": box, "section": section, "kind": visual_type(stem)})
    left_candidates = [anchor for anchor in anchors if anchor["box"]["x"] <= .56][:200]
    explicit = [anchor for anchor in left_candidates if not anchor["bare"]]
    lane = heading_lane(explicit or left_candidates)
    if lane:
        lane_ids = {anchor["id"] for anchor in lane}
        for anchor in left_candidates:
            if not anchor["bare"] or anchor["id"] in lane_ids:
                continue
            closest = min(lane, key=lambda other: abs(other["box"]["y"] - anchor["box"]["y"]))
            paired = any(not a["stem"] and not a["joined"] and not a["bare"] and same_heading_row(anchor, a)
                         and int(a["number"]) == int(anchor["number"]) + 1 for a in anchors)
            if paired or abs(anchor["box"]["x"] - closest["box"]["x"]) <= .06:
                lane_ids.add(anchor["id"])
        lane = [anchor for anchor in left_candidates if anchor["id"] in lane_ids]
    regular = [anchor for anchor in lane if not anchor["joined"]]
    filtered = []
    for anchor in lane:
        if anchor["bare"]:
            neighbors = [a for a in regular if a["section"] == anchor["section"]
                         and abs(a["box"]["x"] - anchor["box"]["x"]) <= .065
                         and abs(a["box"]["y"] - anchor["box"]["y"]) >= .015]
            number = int(anchor["number"])
            paired = any(not a["stem"] and not a["joined"] and not a["bare"] and same_heading_row(anchor, a)
                         and int(a["number"]) == number + 1 for a in anchors)
            if (not (paired or any(int(a["number"]) - number == (1 if a["id"] > anchor["id"] else -1) for a in neighbors))
                    or any(a["number"] == anchor["number"] and not a["bare"] for a in neighbors)):
                continue
        if anchor["joined"]:
            nearby = [a for a in regular if a["section"] == anchor["section"] and not a["bare"]]
            previous = next((a for a in reversed(nearby) if a["id"] < anchor["id"]), None)
            following = next((a for a in nearby if a["id"] > anchor["id"]), None)
            number = int(anchor["number"])
            if any(a["number"] == anchor["number"] for a in nearby) or not (previous or following):
                continue
            if (previous and int(previous["number"]) != number - 1) or (following and int(following["number"]) != number + 1):
                continue
        filtered.append(anchor)
    filtered_ids = {anchor["id"] for anchor in filtered}
    deduplicated = []
    for anchor in filtered:
        if (deduplicated and anchor["section"] == deduplicated[-1]["section"]
                and anchor["box"]["y"] - deduplicated[-1]["box"]["y"] < .012):
            if anchor["box"]["x"] < deduplicated[-1]["box"]["x"]:
                deduplicated[-1] = anchor
        else:
            deduplicated.append(anchor)
    result = []
    claimed = set()
    for anchor in deduplicated:
        if anchor["id"] in claimed:
            continue
        if not anchor["stem"] and not anchor["joined"]:
            last = anchor
            for candidate in sorted(anchors, key=lambda other: other["box"]["x"]):
                if (candidate["stem"] or candidate["joined"] or candidate["id"] in claimed
                        or int(candidate["number"]) != int(last["number"]) + 1
                        or not same_heading_row(last, candidate)
                        or (candidate["bare"] and candidate["id"] not in filtered_ids)):
                    continue
                claimed.add(candidate["id"])
                anchor.setdefault("line_ids", []).append(candidate["id"])
                anchor["number_end"] = candidate["number"]
                last = candidate
        result.append(anchor)
    for before, anchor, after in zip(result, result[1:], result[2:]):
        number = anchor["number"]
        if len(number) != 2 or number[0] != number[1]:
            continue
        digit = int(number[0])
        same_section = before["section"] == anchor["section"] == after["section"]
        near_column = max(abs(item["box"]["x"] - anchor["box"]["x"]) for item in (before, after)) < .12
        if same_section and near_column and int(before.get("number_end", before["number"])) == digit - 1 and int(after["number"]) == digit + 1:
            anchor["number"] = str(digit)
            anchor["corrected_number"] = True
    return result


def body_left(anchors, scan, lines):
    trusted = [a["box"]["x"] for a in anchors if not a.get("corrected_number")] or [a["box"]["x"] for a in anchors]
    leftmost = min(trusted)
    typical = median(trusted)
    seals = [bounds(line)[0] for line in scan.get("vertical", []) if line["x"] < .12 and
             line["h"] >= .23 and line["w"] <= .014 and bounds(line)[0] < leftmost - .005]
    seals.extend(bounds(line["box"])[0] for line in lines if binding_text(normalize(line["text"]), line["box"])
                 and bounds(line["box"])[0] < leftmost - .005)
    return max(0, max(seals, default=0) + .004 if seals else 0, leftmost - min(.020, typical * .16))


def heading_probe(scan):
    """Find a narrow OCR strip and a few isolated glyphs when the full-page pass misses numbers."""
    lines = sorted(scan["lines"], key=lambda line: (line["box"]["y"], line["box"]["x"]))
    anchors = question_heads(lines, section_headers(lines))
    gaps = any(a["section"] == b["section"] and int(a.get("number_end", a["number"])) + 1 != int(b["number"])
               for a, b in zip(anchors, anchors[1:]))
    if len(anchors) >= 2 and all(a["stem"] for a in anchors) and not gaps:
        return None
    ink = scan.get("ink", [])
    glyphs = [box for box in ink if .065 <= box["x"] <= .93 and .004 <= box["w"] <= .042
              and .008 <= box["h"] <= .037 and .035 <= box["y"] <= .95]
    if anchors:
        lane = median(a["box"]["x"] for a in anchors)
    else:
        possible = [box["x"] for box in glyphs if box["x"] < .31]
        if not possible:
            return None
        lane = max(possible, key=lambda x: (sum(abs(value - x) < .010 for value in possible), -x))
    primary = [box for box in glyphs if abs(box["x"] - lane) <= .022]
    dots = [box for box in ink if box["w"] <= .012 and box["h"] <= .010]
    def has_period(box):
        x, y = bounds(box)
        return any(x <= dot["x"] <= x + .013 and abs(bounds(dot)[1] - y) <= .006 for dot in dots)
    def already_read(box):
        return any(intersection(box, line["box"]) >= box["w"] * box["h"] * .42 for line in lines)
    others = [box for box in glyphs if box["x"] >= lane + .16 and has_period(box)
              and any(abs(center(box)[1] - center(left)[1]) <= .012 for left in primary)]
    guesses = [{"box": box, "period": has_period(box)} for box in primary + others
               if not already_read(box) and (box["w"] >= .007 or has_period(box))][:36]
    left, right = max(0, lane - .014), min(1, lane + .045)
    return {"strip": {"x": left, "y": 0, "w": right-left, "h": 1}, "glyphs": guesses}


def supplement_headings(scan, recovered):
    lines = scan["lines"]
    for line in recovered:
        if not re.fullmatch(r"[0-9]{1,3}\.?", normalize(line["text"])):
            continue
        box = line["box"]
        if any(intersection(box, original["box"]) >= box["w"] * box["h"] * .44 for original in lines):
            continue
        lines.append(line)


def parse_contents(texts):
    stem, options, answers = [], [], []
    for value in texts:
        text = value.strip()
        if not text:
            continue
        answered = ANSWER.match(text)
        if answered:
            if answered[1]:
                answers.append(answered[1])
            continue
        options_found = list(OPTION.finditer(text))
        if not options_found:
            stem.append(text)
            continue
        prefix = text[:options_found[0].start()].strip()
        if prefix:
            stem.append(prefix)
        for i, match in enumerate(options_found):
            end = options_found[i+1].start() if i+1 < len(options_found) else len(text)
            options.append({"label": match[1], "text": text[match.end():end].strip()})
    return " ".join(stem), options, " ".join(answers)


def reading_order(lines):
    groups = []
    for line in sorted(lines, key=lambda item: center(item["box"])[1]):
        y = center(line["box"])[1]
        if groups and y - center(groups[-1][0]["box"])[1] <= min(.014, line["box"]["h"] * .45):
            groups[-1].append(line)
        else:
            groups.append([line])
    return [line for group in groups for line in sorted(group, key=lambda item: item["box"]["x"])]


def is_body_line(line, left, right):
    box = line["box"]
    text = normalize(line["text"])
    return (left <= center(box)[0] <= right and not binding_text(text, box) and not PAGE_HEADER.match(text)
            and not is_footer(text, box) and not SYMBOL.fullmatch(text) and not DEDUCTION.fullmatch(text))


def body_ink(scan, left, right):
    return [box for box in scan.get("ink", []) if left <= center(box)[0] <= right
            and .009 <= box["w"] <= .92 and .010 <= box["h"] <= .42
            and box["w"] * box["h"] >= .00016]


def section_fallbacks(lines, headers, anchors, limits, text, ink):
    result = []
    for index, label in headers.items():
        heading = lines[index]
        top = heading["box"]["y"]
        end = min((y for y in limits if y > top + .008), default=1)
        if not label or any(top <= anchor["box"]["y"] < end for anchor in anchors):
            continue
        start = bounds(heading["box"])[1] + .002
        has_text = any(start <= center(line["box"])[1] < end for line in text)
        has_ink = any(start <= box["y"] and bounds(box)[1] <= end for box in ink)
        if not (has_text or has_ink):
            continue
        title = normalize(heading["text"])
        match = SECTION.match(title)
        stem = (match[2] if match else title.lstrip("、.")).strip()
        kind = visual_type(stem)
        result.append({"id": index, "number": label, "section": label, "stem": stem or "参见板块原题截图。",
                       "kind": "picture" if kind == "text" and has_ink and not has_text else kind,
                       "box": heading["box"], "section_only": True})
    return result


def horizontal_coverage(scan, left, right):
    rows = scan.get("row_ink", [])
    if not rows or not rows[0] or right <= left:
        return []
    bins = len(rows[0])
    weights = [(i, min(right, (i + 1) / bins) - max(left, i / bins)) for i in range(bins)
               if left < (i + 1) / bins and right > i / bins]
    total = sum(weight for _, weight in weights)
    return [sum(row[i] * weight for i, weight in weights) / total for row in rows]


def whitespace_before(previous, following, coverage, ink, text):
    """Pick a shared edge immediately above the next heading's leading diagram, when visible."""
    if not coverage:
        return None, False
    top = following["box"]["y"]
    floor_y = max(bounds(previous["box"])[1], top - .16)
    drawings = [box for box in ink if floor_y <= box["y"] < top - .006 and bounds(box)[1] > top + .010
                and box["w"] >= .036 and box["h"] >= .024
                and box["x"] >= following["box"]["x"] + .035]
    upper = min((box["y"] for box in drawings), default=top)
    if drawings:
        adjacent = [box for box in text + ink if floor_y <= box["y"] < upper
                    and any(0 <= picture["y"] - bounds(box)[1] <= .025
                            and box["x"] <= bounds(picture)[0] + .04
                            and bounds(box)[0] >= picture["x"] - .04 for picture in drawings)]
        upper = min([upper, *(box["y"] for box in adjacent)])
    if not drawings:
        floor_y = max(floor_y, top - .035)
    lower = max([floor_y, *(bounds(box)[1] for box in text + ink
                if floor_y <= box["y"] and bounds(box)[1] <= upper - .001)])
    size = len(coverage)
    minimum_rows = max(2, ceil(BOUNDARY_GAP * size))
    runs = []
    start = None
    first, last = ceil(lower * size), min(size - 1, floor(upper * size))
    for i in range(first, last + 2):
        if i <= last and coverage[i] <= 12:
            start = i if start is None else start
        elif start is not None:
            if i - start >= minimum_rows:
                runs.append((start, i))
            start = None
    if not runs:
        return None, bool(drawings)
    start, stop = min(runs, key=lambda run: (sum(coverage[run[0]:run[1]]) / (run[1] - run[0]), -run[1]))
    # Keep the existing gap. Place its lower edge inside the detected blank run.
    return (max(start + minimum_rows, (start + stop) / 2) / size), False


def split_questions(lines, scan):
    headers = section_headers(lines)
    anchors = question_heads(lines, headers)
    if not anchors and not headers:
        return []
    excluded = {index for anchor in anchors for index in [anchor["id"], *anchor.get("line_ids", [])]} | headers.keys()
    limits = [lines[index]["box"]["y"] for index in headers]
    limits.extend(line["box"]["y"] for line in lines if is_footer(normalize(line["text"]), line["box"]))
    left = body_left(anchors or [lines[index] for index in headers], scan, lines)
    if not anchors:
        left = min(left, .14)
    right = max([BODY_RIGHT, *(bounds(a["box"])[0] for a in anchors)])
    body = [line for j, line in enumerate(lines) if j not in excluded and is_body_line(line, left, right)]
    ink = body_ink(scan, left, right)
    anchors.extend(section_fallbacks(lines, headers, anchors, limits, body, ink))
    anchors.sort(key=lambda anchor: anchor["box"]["y"])
    coverage = horizontal_coverage(scan, left, right)
    starts = [anchor["box"]["y"] for anchor in anchors]
    reviews = set()
    for i, (previous, following) in enumerate(zip(anchors, anchors[1:]), 1):
        if (previous.get("section_only") or following.get("section_only")
                or any(previous["box"]["y"] + .008 < y <= starts[i] for y in limits)):
            continue
        edge, review = whitespace_before(previous, following, coverage, ink, [line["box"] for line in body])
        if edge is not None and edge < starts[i] - .005:
            starts[i] = edge
        if review:
            reviews.add(i - 1)
    rows = []
    for i, anchor in enumerate(anchors):
        area = anchor["box"]
        top = starts[i]
        following = anchors[i+1] if i+1 < len(anchors) else None
        boundary = min((y for y in limits if y > top + .008), default=1)
        if following:
            boundary = min(boundary, starts[i+1])
        bottom = boundary - BOUNDARY_GAP
        if bottom <= top:
            continue
        band = [line for line in body if top <= center(line["box"])[1] < bottom]
        band = reading_order(band)
        if not anchor["stem"]:
            band = [line for line in band if any(char.isalnum() for char in line["text"])]
        question, options, answer = parse_contents([anchor["stem"], *(line["text"] for line in band)])
        topic_text = " ".join([question, *(option["text"] for option in options)])
        end_number = anchor.get("number_end", anchor["number"])
        boundary_review = bool(following and boundary == starts[i+1]
                               and following["section"] == anchor["section"]
                               and end_number.isdecimal() and following["number"].isdecimal()
                               and int(following["number"]) != int(end_number) + 1)
        whole_section = anchor.get("section_only")
        row_left = min(left, area["x"]) if whole_section else left
        has_diagram = not anchor["stem"] and any(top <= box["y"] and bounds(box)[1] <= bottom
                                                 and box["w"] >= .036 and box["h"] >= .024 for box in ink)
        kind = "picture" if anchor["kind"] == "text" and (not question or has_diagram) else anchor["kind"]
        rows.append({"number": anchor["number"], **({"number_end": end_number} if end_number != anchor["number"] else {}),
                     "text": question or "参见原题截图。", "topic": topic_for(topic_text),
                     "box": {"x": row_left, "y": top, "w": right - row_left, "h": bottom - top},
                     "marked": False, "options": options, "student_answer": answer, "marks": [],
                     "anchor_box": area, "section": anchor["section"], "visual_type": kind,
                     "heading": anchor["stem"], "band_lines": band, "boundary_review": boundary_review,
                     "whitespace_review": i in reviews})
    return rows


def printed_marks(lines, color_marks):
    result = []
    for line in lines:
        text = line["text"].strip()
        if SYMBOL.fullmatch(text) or DEDUCTION.fullmatch(text):
            kind = "correct" if text in TICKS else "cross" if text in CROSSES else "deduction"
            result.append({"kind": kind, "box": line["box"], "text": text})
    for item in color_marks:
        mark = {"kind": item.get("kind", "uncertain"), "box": item.get("box", item), "text": ""}
        old = next((old for old in result if intersection(mark["box"], old["box"]) >=
                    .4 * min(mark["box"]["w"] * mark["box"]["h"], old["box"]["w"] * old["box"]["h"])), None)
        if old is not None:
            old["colored"] = True
            continue
        mark["colored"] = True
        result.append(mark)
    return result


def attach_marks(rows, marks):
    from backend.services.visual_questions import contains

    loose = []
    for mark in marks:
        if mark["kind"] == "correct":
            continue
        choices = [row for row in rows if row["number"] and row["box"] and contains(row["box"], *center(mark["box"]))]
        if len(choices) != 1:
            loose.append({"number": "", "text": "", "topic": "", "box": mark["box"], "marked": False,
                          "status": "unmatched", "options": [], "student_answer": "", "marks": [mark]})
            continue
        row = choices[0]
        row["marks"].append(mark)
        if mark["kind"] in POSITIVE:
            row["marked"] = True
    return loose


def candidates(scan):
    from backend.services.visual_questions import contains, enrich

    lines = sorted(scan["lines"], key=lambda line: (line["box"]["y"], line["box"]["x"]))
    rows = split_questions(lines, scan)
    enrich(rows, scan)
    visual_boxes = [row["box"] for row in rows if row["visual_type"] != "text"]
    marks = [mark for mark in printed_marks(lines, scan["marks"])
             if mark.get("colored") or not any(contains(box, *center(mark["box"])) for box in visual_boxes)]
    # Printed exercise content and score annotations are handled independently.
    loose = attach_marks(rows, marks)
    for row in rows:
        row["status"] = "matched" if row["marked"] else "uncertain" if row["marks"] else "context"
        for key in ("band_lines", "heading"):
            row.pop(key, None)
    return sorted(rows + loose, key=lambda row: (row["box"]["y"], row["box"]["x"]))


def crop_region(rows):
    boxes = [row["box"] for row in rows if row["number"] and row["box"]]
    return union(boxes) if boxes else {"x": .12, "y": .14, "w": .88, "h": .86}


def make_hints(rows, crop):
    def relative(box):
        return {
            "x": max(0, round(1000 * (box["x"] - crop["x"]) / crop["w"])),
            "y": max(0, round(1000 * (box["y"] - crop["y"]) / crop["h"])),
            "width": round(1000 * box["w"] / crop["w"]),
            "height": round(1000 * box["h"] / crop["h"]),
        }
    return [{"question_no": row["number"], "region": relative(row["box"]),
             "observations": [mark["kind"] for mark in row["marks"]]}
            for row in rows[:80] if bounds(row["box"])[1] > crop["y"]]


def absolute(region, crop):
    if region["page"] != 1:
        return None
    x, y, w, h = (region[key] / 1000 for key in ("x", "y", "width", "height"))
    if not (0 <= x < x+w <= 1 and 0 <= y < y+h <= 1):
        return None
    return {"x": crop["x"] + x * crop["w"], "y": crop["y"] + y * crop["h"],
            "w": w * crop["w"], "h": h * crop["h"]}


def merge_visual(rows, result, crop):
    from backend.services.visual_questions import contains

    for candidate in result["candidates"]:
        marks = [{"kind": mark["kind"], "box": box, "text": (mark["visible_text"] or "")[:40]}
                 for mark in candidate["marks"] if (box := absolute(mark["region"], crop))]
        new_marks = [mark for mark in marks if not any(intersection(old["box"], mark["box"]) > 0
                                                       for row in rows for old in row["marks"])]
        rows.extend(attach_marks(rows, new_marks))
        if candidate["answer_status"] == "readable" and candidate["student_answer"]:
            hit = [row for row in rows if row["number"] and row["number"] == candidate["question_no"]
                   and any(contains(row["box"], *center(mark["box"])) for mark in marks)]
            if len(hit) == 1:
                hit[0]["student_answer"] = hit[0]["student_answer"] or candidate["student_answer"][:900]
    for row in rows:
        if row["number"] and row["marks"]:
            row["status"] = "matched" if row["marked"] else "uncertain"
    return sorted(rows, key=lambda row: (row["box"]["y"], row["box"]["x"]))
