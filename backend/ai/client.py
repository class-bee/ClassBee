import base64
import json
from pathlib import Path
from urllib.error import HTTPError
from urllib.request import HTTPRedirectHandler, Request, build_opener

from backend.ai.settings import ModelConfig

ROOT = Path(__file__).resolve().parents[2]
SCHEMA = ROOT / "contracts" / "extraction.schema.json"
PROMPT = Path(__file__).with_name("prompts") / "extract.md"


class VisionError(Exception):
    pass


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


http_open = build_opener(NoRedirect()).open


def check_schema(value, definition, root):
    if "$ref" in definition:
        return check_schema(value, root["$defs"][definition["$ref"].rsplit("/", 1)[-1]], root)
    kinds = definition["type"]
    if isinstance(kinds, str):
        kinds = [kinds]
    expected = {"object": dict, "array": list, "string": str, "integer": int, "null": type(None)}
    if type(value) not in [expected[kind] for kind in kinds] or ("enum" in definition and value not in definition["enum"]):
        raise VisionError("视觉模型返回的数据不符合约定。")
    if isinstance(value, dict):
        if set(value) != set(definition["required"]):
            raise VisionError("视觉模型返回的字段不完整。")
        for key, child in definition["properties"].items():
            check_schema(value[key], child, root)
    if isinstance(value, list):
        if len(value) > 100:
            raise VisionError("视觉模型返回的候选过多。")
        for item in value:
            check_schema(item, definition["items"], root)


def model_text(config: ModelConfig, instructions, text, *, image=None, schema=None, schema_name="mistake_extraction", max_tokens=800):
    responses = config.protocol == "responses"
    content = [{"type": "input_text" if responses else "text", "text": text}]
    if image is not None:
        data = "data:image/jpeg;base64," + base64.b64encode(image).decode()
        content.append({"type": "input_image", "image_url": data, "detail": "high"} if responses
                       else {"type": "image_url", "image_url": {"url": data, "detail": "high"}})

    message = {"role": "user", "content": content if image is not None else text}
    if responses:
        payload = {"model": config.model, "instructions": instructions, "input": [message],
                   "max_output_tokens": max_tokens}
        if config.provider == "deepseek":
            payload["reasoning"] = {"effort": "none"}
        else:
            payload["store"] = False
        if schema is not None:
            format = {"type": "json_schema", "name": schema_name, "schema": schema}
            if config.provider != "deepseek":
                format["strict"] = True
            payload["text"] = {"format": format}
    else:
        payload = {"model": config.model, "messages": [{"role": "system", "content": instructions}, message],
                   "max_tokens": max_tokens, "stream": False}
        if schema is not None:
            payload["response_format"] = {"type": "json_schema", "json_schema": {
                "name": schema_name, "strict": True, "schema": schema,
            }}

    headers = {"Content-Type": "application/json"}
    if config.key:
        headers["Authorization"] = f"Bearer {config.key}"
    request = Request(config.endpoint, json.dumps(payload).encode(), headers, method="POST")
    try:
        with http_open(request, timeout=60 if image is not None or schema is not None else 25) as response:
            result = json.load(response)
        if responses:
            if result.get("status") != "completed":
                raise VisionError("模型未完成本次请求。")
            output = "".join(part["text"] for item in result.get("output", []) if item.get("type") == "message"
                             for part in item.get("content", []) if part.get("type") == "output_text")
        else:
            selected = result["choices"][0]
            output = selected["message"]["content"]
            if selected.get("finish_reason") in ("length", "content_filter"):
                raise VisionError("模型未完成本次请求。")
        if not isinstance(output, str) or not output.strip():
            raise VisionError("接口未返回有效的模型文本，请检查协议和模型名称。")
        return output.strip()
    except HTTPError as error:
        detail = {401: "请核对密钥。", 403: "请检查账户或模型权限。", 404: "请核对 API 地址和模型名称。",
                  429: "请求受限，请稍后重试。"}
        raise VisionError(f"接口请求失败（HTTP {error.code}）。{detail.get(error.code, '')}") from error
    except (OSError, ValueError, AttributeError, KeyError, TypeError, IndexError) as error:
        raise VisionError("接口未返回可用结果，请检查地址、协议或网络。") from error


def extract(photo, hints, config):
    schema = json.loads(SCHEMA.read_text())
    output = model_text(config, PROMPT.read_text(), f"本机 OCR 的题号和位置提示：{json.dumps(hints, ensure_ascii=False)}",
                        image=photo, schema=schema, max_tokens=12000)
    try:
        value = json.loads(output)
    except ValueError as error:
        raise VisionError("视觉模型未返回有效的 JSON。") from error
    check_schema(value, schema, schema)
    return value


def test_connection(config):
    model_text(config, "请用极短的文字回答。", "回复：连接成功", max_tokens=256)


def learning_report(config, evidence):
    return model_text(config, PROMPT.with_name("report.md").read_text(), evidence)


def template_topics(config, questions):
    schema = json.loads(SCHEMA.with_name("template-topics.schema.json").read_text())
    prompt = PROMPT.with_name("template-topics.md").read_text()
    suggested = []
    for start in range(0, len(questions), 15):
        batch = questions[start:start + 15]
        output = model_text(config, prompt, json.dumps({"questions": batch}, ensure_ascii=False),
                            schema=schema, schema_name="template_topics", max_tokens=3000)
        try:
            value = json.loads(output)
        except ValueError as error:
            raise VisionError("知识点建议未返回有效的 JSON。") from error
        check_schema(value, schema, schema)
        remaining = {question["row"] for question in batch}
        for item in value["items"]:
            row, topic = item["row"], item["topic"].strip()
            if row not in remaining or not 0 < len(topic) <= 80 or "\n" in topic:
                raise VisionError("知识点建议含有无法关联到原题的内容。")
            remaining.remove(row)
            suggested.append({"row": row, "topic": topic})
    return {"items": suggested}


def question_figure(config, stem, picture):
    schema = json.loads(SCHEMA.with_name("question-figure.schema.json").read_text())
    prompt = PROMPT.with_name("question-figure.md").read_text()
    output = model_text(config, prompt, json.dumps({"stem": stem}, ensure_ascii=False),
                        image=picture, schema=schema, schema_name="question_figure", max_tokens=4200)
    try:
        value = json.loads(output)
    except ValueError as error:
        raise VisionError("图形识别未返回有效的 JSON。") from error
    check_schema(value, schema, schema)
    return value

def question_diagnosis(config, questions):
    schema = json.loads(SCHEMA.with_name("diagnosis.schema.json").read_text())
    output = model_text(config, PROMPT.with_name("diagnose.md").read_text(),
                        json.dumps({"questions": questions}, ensure_ascii=False),
                        schema=schema, schema_name="knowledge_diagnosis", max_tokens=12000)
    try:
        value = json.loads(output)
    except ValueError as error:
        raise VisionError("诊断结果不是有效的 JSON。") from error
    check_schema(value, schema, schema)
    return value
