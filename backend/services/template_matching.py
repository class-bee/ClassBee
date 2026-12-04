from collections import Counter
from statistics import median
import unicodedata

from backend.services.extraction import POSITIVE, center
from backend.services.visual_questions import contains


def question_key(row):
    return row.get("section", ""), row["number"]


def unique_number(rows, key=question_key):
    counts = Counter(key(row) for row in rows if row["number"] and row["box"])
    return {key(row): row for row in rows if row["box"] and counts[key(row)] == 1}


def landmark(row):
    area = row.get("anchor_box") or row["box"]
    return area["x"], area["y"]


def printed_bigrams(row):
    text = unicodedata.normalize("NFKC", row.get("text", "")).lower()
    text = "".join(char for char in text if char.isalnum() or char in "+-×÷*/=<>")[:500]
    return set(zip(text, text[1:]))


def text_overlap(a, b):
    if min(len(a), len(b)) < 4:
        return 0
    return 2 * len(a & b) / (len(a) + len(b))


def matching_page(document, observed):
    count = document.get("page_count", 1)
    if count == 1:
        return 1
    printed_rows = [(q, printed_bigrams(q)) for q in observed if q["number"]]
    if not printed_rows:
        return None
    ranked = []
    for page in range(1, count + 1):
        questions = [q for q in document["questions"] if q.get("page", 1) == page]
        originals = [(q, printed_bigrams(q)) for q in questions]
        points = strong = 0
        for printed, text in printed_rows:
            same = [words for original, words in originals if original["number"] == printed["number"]
                    and not (original.get("section") and printed.get("section") and question_key(original) != question_key(printed))]
            similar = max((text_overlap(text, words) for words in same), default=0)
            if similar >= .55:
                strong += 1
            points += (.36 if same else 0) + .64 * similar
        ranked.append((points / len(printed_rows), strong, page))
    ranked.sort(reverse=True)
    best, strong, page = ranked[0]
    margin = best - ranked[1][0]
    if strong and best >= .28 and margin >= .12:
        return page
    if len(printed_rows) >= 2 and best >= .29 and margin >= .25:
        return page
    return None


def affine_mapping(pairs):
    # Non-collinear headings let us correct the slope across columns in phone photos.
    count = len(pairs)
    mean_x = sum(src[0] for src, _ in pairs) / count
    mean_y = sum(src[1] for src, _ in pairs) / count
    offsets = [(x - mean_x, y - mean_y) for (x, y), _ in pairs]
    xx = sum(x * x for x, _ in offsets)
    yy = sum(y * y for _, y in offsets)
    xy = sum(x * y for x, y in offsets)
    determinant = xx * yy - xy * xy
    if count < 4 or determinant < .0002:
        return None
    axes = []
    for axis in range(2):
        targets = [dest[axis] for _, dest in pairs]
        xz = sum(x * target for (x, _), target in zip(offsets, targets))
        yz = sum(y * target for (_, y), target in zip(offsets, targets))
        axes.append(((yy * xz - xy * yz) / determinant, (xx * yz - xy * xz) / determinant, sum(targets) / count))
    (a, b, mx), (c, d, my) = axes
    if not (.65 <= a <= 1.55 and .65 <= d <= 1.55 and abs(b) <= .35 and abs(c) <= .35):
        return None
    return lambda x, y: (mx + a * (x - mean_x) + b * (y - mean_y), my + c * (x - mean_x) + d * (y - mean_y))


def normalize_mapping(template, observed):
    """Align unique shared question headings and keep uncertain matches reviewable."""
    blank = unique_number(template)
    graded = unique_number(observed)
    if len(template) == 1 and len(blank) == 1:
        number, question = next(iter(blank.items()))
        row = graded.get(number)
        if row and text_overlap(printed_bigrams(row), printed_bigrams(question)) >= .65:
            x, y = landmark(row)
            tx, ty = landmark(question)
            return lambda px, py: (px + tx - x, py + ty - y), True
    matched = [(graded[key], question) for key, question in blank.items() if key in graded]
    by_number = unique_number(observed, lambda row: row["number"])
    used = {id(question) for _, question in matched}
    for number, question in unique_number(template, lambda row: row["number"]).items():
        row = by_number.get(number)
        if row and id(question) not in used and not (row.get("section") and question.get("section")):
            matched.append((row, question))
    pairs = [(landmark(row), landmark(question)) for row, question in matched]
    if len(pairs) < 2:
        return lambda x, y: (x, y), False
    source_x = [src[0] for src, _ in pairs]
    target_x = [dest[0] for _, dest in pairs]
    source_y = [src[1] for src, _ in pairs]
    target_y = [dest[1] for _, dest in pairs]
    scale_y = axis_scale(source_y, target_y, .12)
    scale_x = axis_scale(source_x, target_x, .19)
    shift_x = median(dest - scale_x * src for src, dest in zip(source_x, target_x))
    shift_y = median(dest - scale_y * src for src, dest in zip(source_y, target_y))
    def aligned(transform):
        projected = [(transform(*src), dest) for src, dest in pairs]
        return sum(abs(x - tx) <= .10 and abs(y - ty) <= .055
                   for (x, y), (tx, ty) in projected) >= max(2, len(pairs) * .75)

    affine = affine_mapping(pairs)
    if affine and aligned(affine):
        return affine, True
    def scale(x, y):
        return x * scale_x + shift_x, y * scale_y + shift_y

    return scale, aligned(scale)


def axis_scale(source, target, separation):
    ratios = []
    for i, base in enumerate(source):
        for j, value in enumerate(source[i + 1:], i + 1):
            if abs(value - base) >= separation:
                ratio = (target[j] - target[i]) / (value - base)
                if .65 <= ratio <= 1.55:
                    ratios.append(ratio)
    return median(ratios) if ratios else 1


def canonical_row(source, question=None):
    return {**source, "number": question["number"] if question else "",
            "text": question["text"] if question else "", "topic": question["topic"] if question else "",
            "options": question["options"] if question else [],
            "section": question.get("section", "") if question else "",
            "number_end": question.get("number_end", "") if question else "",
            "template_question_id": question["id"] if question else "",
            "student_answer": source.get("student_answer", "") if question else "",
            "marked": bool(question and source["marked"]), "status": "matched" if question else "unmatched"}


def match_to_template(questions, rows):
    transform, calibrated = normalize_mapping(questions, rows)
    originals = [q for q in questions if q["box"]]
    graded_by_key = unique_number(rows)
    matches, pending = {}, []
    for row in rows:
        if not row["marked"] and not row.get("marks"):
            continue
        evidence = row.get("marks") or [{"kind": "cross" if row["marked"] else "uncertain", "box": row["box"]}]
        for mark in evidence:
            if not mark.get("box"):
                continue
            x, y = transform(*center(mark["box"]))
            choices = [q for q in originals if contains(q["box"], x, y)]
            definite = mark["kind"] in POSITIVE
            if not calibrated or len(choices) != 1:
                pending.append(canonical_row({**row, "box": mark["box"], "marks": [mark]}))
                continue
            chosen = choices[0]
            key = chosen["id"]
            if key in matches:
                matches[key]["marks"].append(mark)
                matches[key]["marked"] |= definite
            else:
                observed = graded_by_key.get(question_key(chosen))
                if observed is None and row["number"] == chosen["number"] and not (row.get("section") and chosen.get("section")):
                    observed = row
                matches[key] = canonical_row({**(observed or row), "box": observed["box"] if observed else None,
                                              "student_answer": observed.get("student_answer", "") if observed else "",
                                              "marks": [mark], "marked": definite}, chosen)
            matches[key]["status"] = "matched" if matches[key]["marked"] else "uncertain"
    return list(matches.values()) + pending, calibrated
