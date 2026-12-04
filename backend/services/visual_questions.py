import re
from statistics import median

from backend.services.extraction import bounds, center, normalize, parse_contents, union
from learning import topic_for

KINDS = {"text", "picture", "sequence", "mixed"}


def contains(box, x, y, padding=0):
    right, bottom = bounds(box)
    return box["x"] - padding <= x <= right + padding and box["y"] - padding <= y <= bottom + padding


def rectangle(left, top, right, bottom):
    return {"x": left, "y": top, "w": right - left, "h": bottom - top}


def aligned_rules(rules, left, right, top, bottom):
    """Join small gaps in horizontal rules from weak print or occlusion."""
    bands = []
    for line in sorted(rules, key=lambda line: (line["y"], line["x"])):
        if not top <= line["y"] <= bottom or not left <= line["x"] < right:
            continue
        band = next((band for band in reversed(bands) if abs(band[0]["y"] - line["y"]) < .007), None)
        if band is None:
            bands.append([line])
        else:
            band.append(line)
    result = []
    for band in bands:
        packed = []
        for line in sorted(band, key=lambda line: line["x"]):
            if packed and line["x"] <= bounds(packed[-1])[0] + .013:
                packed[-1] = union([packed[-1], line])
            else:
                packed.append(line)
        result.extend(line for line in packed if line["w"] >= .075)
    return result


def ruled_regions(scan, left, right, top, bottom):
    rules = aligned_rules(scan.get("horizontal", []), left, right, top, bottom)
    regions = []
    for upper in rules:
        for lower in rules:
            height = lower["y"] - upper["y"]
            if not .023 <= height <= .23 or abs(lower["x"] - upper["x"]) > .025:
                continue
            end = bounds(upper)[0]
            if abs(bounds(lower)[0] - end) > .026:
                continue
            y = upper["y"]
            borders = sorted(center(v)[0] for v in scan.get("vertical", [])
                             if v["w"] <= .012 and upper["x"] - .019 <= center(v)[0] <= end + .019
                             and v["y"] <= y + min(.018, height * .22)
                             and bounds(v)[1] >= lower["y"] - min(.017, height * .20))
            split = []
            for x in borders:
                if not split or x - split[-1] > .008:
                    split.append(x)
            if len(split) < 2 or split[0] > upper["x"] + .022 or split[-1] < end - .022:
                continue
            region = rectangle(split[0], y, split[-1], lower["y"])
            if any(abs(region["x"] - old["x"]) < .018 and abs(y - old["y"]) < .012
                   and abs(region["w"] - old["w"]) < .024 for old, _ in regions):
                continue
            regions.append((region, split))
    return sorted(regions, key=lambda item: (round(item[0]["y"], 2), item[0]["x"]))


def describe_pictures(regions, scan, stem):
    picture_boxes = [box for box, borders in regions if len(borders) == 2 and box["h"] >= .038]
    # Only a row of separately framed pictures has a dependable one-group-to-one-blank layout.
    if not re.search(r"看图写数|数一数.*(?:填|写)|数数.*填", stem) or len(picture_boxes) < 2:
        return ""
    descriptions = []
    for index, box in enumerate(picture_boxes, 1):
        x2, y2 = bounds(box)
        inside = [ink for ink in scan.get("ink", []) if ink["x"] > box["x"] + .001
                  and ink["y"] > box["y"] + .001 and bounds(ink)[0] < x2 - .001 and bounds(ink)[1] < y2 - .001
                  and .075 * box["w"] <= ink["w"] <= .82 * box["w"]
                  and .10 * box["h"] <= ink["h"] <= .88 * box["h"]]
        count = len(inside)
        descriptions.append(f"第 {index} 组约有 {count} 个物体" if count else f"第 {index} 组待核对数量")
    return "。".join(descriptions) + "。"


def sequence_cells(regions, scan):
    rows = []
    for box, borders in regions:
        widths = [right - left for left, right in zip(borders, borders[1:])]
        if len(widths) < 3 or min(widths) < median(widths) * .67 or max(widths) > median(widths) * 1.43:
            continue
        cells = []
        for left, right in zip(borders, borders[1:]):
            area = rectangle(left, box["y"], right, bounds(box)[1])
            numbers = [normalize(token["text"]) for token in scan.get("numbers", [])
                       if contains(area, *center(token["box"]))]
            ink = any(inner["x"] > left + .003 and bounds(inner)[0] < right - .003
                      and inner["y"] > box["y"] + .007 and bounds(inner)[1] < bounds(box)[1] - .006
                      and inner["h"] > box["h"] * .10 for inner in scan.get("ink", []))
            value = numbers[0] if len(numbers) == 1 else "?" if numbers or ink else "□"
            cells.append({"value": value, "box": area})
        rows.append(cells)
    return rows


def describe_sequences(row):
    sequences = row.pop("sequences", [])
    if not sequences:
        return
    description = "\n".join(
        f"第 {index} 行：" + "、".join(cell["value"] for cell in cells)
        for index, cells in enumerate(sequences, 1))
    row["visual_description"] = "\n".join(filter(None, [row.get("visual_description"), description]))


def enrich(rows, scan):
    for row in rows:
        anchor, box = row["anchor_box"], row["box"]
        left = box["x"]
        right, bottom = bounds(box)
        top = bounds(anchor)[1] - .003
        if bottom <= top:
            continue
        has_rules = any(line["w"] >= .075 and top <= line["y"] <= bottom and left <= line["x"] < right
                        for line in scan.get("horizontal", []))
        if row["visual_type"] == "text" and not has_rules:
            continue
        regions = ruled_regions(scan, left, right, top, bottom) if has_rules else []
        if row["visual_type"] == "text":
            if not any(len(borders) > 2 for _, borders in regions):
                continue
            row["visual_type"] = "mixed"
        heading = row["heading"]
        if regions:
            cells = [region for region, _ in regions]
            texts = []
            for line in row["band_lines"]:
                x, y = center(line["box"])
                text = normalize(line["text"])
                if any(contains(region, x, y) for region in cells) or re.fullmatch(r"[()_\-\s]+", text):
                    continue
                if row["visual_type"] == "sequence" and re.fullmatch(r"[()\d□?、.\s]+", text):
                    continue
                texts.append(line["text"])
            question, options, answer = parse_contents([heading, *texts])
            row.update(text=question or row["text"], options=options, student_answer=answer,
                       topic=topic_for(" ".join([question, *(option["text"] for option in options)])) or row["topic"])
        if row["visual_type"] in ("picture", "mixed"):
            row["visual_description"] = describe_pictures(regions, scan, heading)
        if row["visual_type"] in ("sequence", "mixed"):
            row["sequences"] = sequence_cells(regions, scan)
