import csv
import io
import posixpath
import re
import unicodedata
import zipfile
from xml.etree import ElementTree as ET

MAIN = "http://schemas.openxmlformats.org/spreadsheetml/2006/main"
REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships"
PKG = "http://schemas.openxmlformats.org/package/2006/relationships"
HEADERS = ("姓名", "学号", "班级")
ALIASES = {
    "姓名": ("姓名", "学生姓名", "学生", "name"),
    "学号": ("学号", "学生编号", "student_id", "studentid"),
    "班级": ("班级", "班级名称", "class"),
}


def numeric_number(value):
    value = unicodedata.normalize("NFKC", value).strip()
    if not re.fullmatch(r"[0-9]{1,12}", value) or int(value) < 1:
        raise ValueError("学号须为正整数，如 1、2、3。")
    return str(int(value))


def normalize_existing_numbers(db):
    for (classroom,) in db.execute("SELECT name FROM classrooms"):
        students = db.execute("SELECT id, number FROM students WHERE classroom = ?", (classroom,)).fetchall()
        migrated = []
        prefixes = set()
        for student_id, value in students:
            try:
                number = numeric_number(value)
            except ValueError:
                old = re.fullmatch(r"([A-Za-z]+)[-_ ]*([0-9]{1,12})", value)
                if not old or not int(old[2]):
                    break
                prefixes.add(old[1].lower())
                number = numeric_number(old[2])
            migrated.append((student_id, value, number))
        if len(prefixes) > 1 or len(migrated) != len(students) or len({row[2] for row in migrated}) != len(students):
            continue
        for student_id, original, number in migrated:
            if original != number:
                db.execute("UPDATE students SET number = ?, legacy_number = ? WHERE id = ?",
                           (number, original, student_id))


def import_student(db, classroom, number, name):
    existing = db.execute("SELECT id FROM students WHERE classroom = ? AND number = ?",
                          (classroom, number)).fetchone()
    if existing:
        db.execute("UPDATE students SET name = ?, legacy_number = NULL WHERE id = ?", (name, existing[0]))
        return
    unnumbered = [(student_id, old) for student_id, old in db.execute(
        "SELECT id, number FROM students WHERE classroom = ? AND name = ?", (classroom, name)
    ) if not re.fullmatch(r"[1-9][0-9]{0,11}", old)]
    if len(unnumbered) > 1:
        raise ValueError(f"「{name}」有同名旧档案，需先核对旧名单。")
    if unnumbered:
        student_id, old = unnumbered[0]
        db.execute("UPDATE students SET number = ?, legacy_number = ? WHERE id = ?", (number, old, student_id))
    else:
        db.execute("INSERT INTO students(name, number, classroom) VALUES (?, ?, ?)", (name, number, classroom))


def tag(name):
    return "{" + MAIN + "}" + name


def excel_rows(content):
    with zipfile.ZipFile(io.BytesIO(content)) as file:
        if sum(item.file_size for item in file.infolist()) > 60_000_000:
            raise ValueError("Excel 文件解压后过大。")
        workbook = ET.fromstring(file.read("xl/workbook.xml"))
        first = workbook.find(f"{tag('sheets')}/{tag('sheet')}")
        if first is None:
            return []
        key = first.get("{" + REL + "}id")
        links = ET.fromstring(file.read("xl/_rels/workbook.xml.rels"))
        target = next(link.get("Target") for link in links if link.get("Id") == key)
        path = target.lstrip("/") if target.startswith("/") else posixpath.normpath("xl/" + target)
        strings = []
        if "xl/sharedStrings.xml" in file.namelist():
            source = ET.fromstring(file.read("xl/sharedStrings.xml"))
            strings = ["".join(node.itertext()) for node in source.iter(tag("si"))]
        sheet = ET.fromstring(file.read(path))
        result = []
        for row in sheet.iter(tag("row")):
            values = []
            for cell in row.findall(tag("c")):
                reference = re.match(r"[A-Z]+", cell.get("r", ""))
                col = len(values)
                if reference:
                    col = 0
                    for letter in reference[0]:
                        col = col * 26 + ord(letter) - 64
                    col -= 1
                if col > 255:
                    continue
                while len(values) <= col:
                    values.append("")
                value = cell.findtext(tag("v")) or ""
                if cell.get("t") == "s":
                    value = strings[int(value)]
                elif cell.get("t") == "inlineStr":
                    value = "".join(t.text or "" for t in cell.iter(tag("t")))
                values[col] = value
            result.append(values)
        return result


def parse_roster(content, filename):
    if filename.lower().endswith(".xlsx"):
        try:
            rows = excel_rows(content)
        except (zipfile.BadZipFile, ET.ParseError, KeyError, StopIteration, IndexError, TypeError):
            raise ValueError("无法读取这个 Excel 文件，请使用 .xlsx 名单模板。")
    elif filename.lower().endswith(".csv"):
        try:
            sheet = content.decode("utf-8-sig")
        except UnicodeDecodeError:
            sheet = content.decode("gb18030", errors="replace")
        rows = list(csv.reader(io.StringIO(sheet)))
    else:
        raise ValueError("请选择 .xlsx 或 .csv 格式的名单。")
    rows = [row for row in rows if any(str(value).strip() for value in row)]
    if not rows:
        raise ValueError("名单为空。")
    header = [v.strip().lower() for v in rows[0]]
    indices = {name: next((i for i, value in enumerate(header) if value in aliases), None)
               for name, aliases in ALIASES.items()}
    if any(indices[name] is None for name in ("姓名", "学号")):
        raise ValueError("第一行需要包含「姓名」和「学号」两列。「班级」可留空。")
    if len(rows) > 2001:
        raise ValueError("一次最多导入 2000 名学生。")
    result = []
    for line, row in enumerate(rows[1:], start=2):
        def get(name):
            index = indices[name]
            return row[index].strip() if index is not None and index < len(row) else ""
        name, number, classroom = (get(key) for key in HEADERS)
        if not name or not number:
            raise ValueError(f"第 {line} 行的姓名和学号都需要填写。")
        if any(len(value) > 64 for value in (name, number, classroom)):
            raise ValueError(f"第 {line} 行的单元格超过 64 个字。")
        try:
            number = numeric_number(number)
        except ValueError as error:
            raise ValueError(f"第 {line} 行：{error}") from error
        result.append((classroom or "默认班级", number, name))
    if not result:
        raise ValueError("表头下还没有学生名单。")
    if len({(classroom, number) for classroom, number, _ in result}) != len(result):
        raise ValueError("同一班级出现重复学号，请修改名单后重新导入。")
    return result


def template():
    output = io.BytesIO()
    with zipfile.ZipFile(output, "w", zipfile.ZIP_DEFLATED) as file:
        file.writestr("[Content_Types].xml", """<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">
          <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>
          <Default Extension="xml" ContentType="application/xml"/>
          <Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>
          <Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>
        </Types>""")
        file.writestr("_rels/.rels", f'<Relationships xmlns="{PKG}"><Relationship Id="rId1" Type="{REL}/officeDocument" Target="xl/workbook.xml"/></Relationships>')
        file.writestr("xl/workbook.xml", f'<workbook xmlns="{MAIN}" xmlns:r="{REL}"><sheets><sheet name="学生名单" sheetId="1" r:id="rId1"/></sheets></workbook>')
        file.writestr("xl/_rels/workbook.xml.rels", f'<Relationships xmlns="{PKG}"><Relationship Id="rId1" Type="{REL}/worksheet" Target="worksheets/sheet1.xml"/></Relationships>')
        rows = []
        for index, values in enumerate((HEADERS, ("示例学生", "1", "五年级二班")), start=1):
            cells = "".join(f'<c r="{col}{index}"><v>{value}</v></c>' if index == 2 and col == "B"
                            else f'<c r="{col}{index}" t="inlineStr"><is><t>{value}</t></is></c>'
                            for col, value in zip("ABC", values))
            rows.append(f'<row r="{index}">{cells}</row>')
        file.writestr("xl/worksheets/sheet1.xml", f'<worksheet xmlns="{MAIN}"><sheetData>{"".join(rows)}</sheetData></worksheet>')
    return output.getvalue()
