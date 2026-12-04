from dataclasses import dataclass, field
import json
import os
from pathlib import Path
from tempfile import NamedTemporaryFile
from threading import Lock
from urllib.parse import urlsplit, urlunsplit

ROOT = Path(__file__).resolve().parents[2]
CONFIG_FILE = ROOT / ".local" / "model-settings.json"
OLD_FILE = ROOT / ".local" / "vision.json"
DEEPSEEK_MODELS = ("deepseek-flash", "deepseek-v4-pro")
PROTOCOLS = {"responses": "/responses", "chat": "/chat/completions"}
LABELS = {"deepseek": "DeepSeek", "custom": "自定义接口", "local": "本机"}
LOCK = Lock()


@dataclass(frozen=True)
class ModelConfig:
    provider: str
    endpoint: str
    model: str
    key: str = field(repr=False)
    protocol: str = "responses"
    vision: bool = False

    @property
    def label(self):
        return LABELS[self.provider]

    @property
    def host(self):
        return urlsplit(self.endpoint).netloc


def read_object(path):
    try:
        data = json.loads(path.read_text())
        return data if isinstance(data, dict) else {}
    except (OSError, ValueError):
        return {}


def old_custom():
    previous = read_object(OLD_FILE)
    key = os.environ.get("OPENAI_API_KEY") or previous.get("api_key")
    if isinstance(key, str) and key.strip():
        return {
            "address": "https://api.openai.com/v1", "key": key.strip(),
            "model": os.environ.get("BX_PAPER_VISION_MODEL") or previous.get("model") or "gpt-5.4-mini",
            "protocol": "responses", "vision": True,
        }
    return {}


def load_settings():
    loaded = read_object(CONFIG_FILE)
    legacy = old_custom() if "custom" not in loaded or "active" not in loaded else {}
    active = loaded.get("active")
    deepseek = loaded.get("deepseek")
    custom = loaded.get("custom", legacy)
    return {"active": active if isinstance(active, str) and active in LABELS else ("custom" if legacy else "local"),
            "deepseek": deepseek if isinstance(deepseek, dict) else {},
            "custom": custom if isinstance(custom, dict) else {}}


def model_endpoint(address, protocol):
    if protocol not in PROTOCOLS or not isinstance(address, str) or not address or len(address) > 500:
        raise ValueError("请填写 API 地址和协议。")
    address = address.strip()
    if any(character.isspace() for character in address):
        raise ValueError("API 地址不能包含空格。")
    parts = urlsplit(address)
    if (not parts.hostname or parts.username is not None or parts.password is not None
        or parts.query or parts.fragment or "?" in address or "#" in address):
        raise ValueError("请填写不含账号、查询参数或片段的 API 地址。")
    _ = parts.port
    if parts.scheme != "https" and not (parts.scheme == "http" and parts.hostname in ("localhost", "127.0.0.1", "::1")):
        raise ValueError("请使用 HTTPS 地址。本机接口可以使用 HTTP。")
    path = parts.path.rstrip("/")
    suffix = PROTOCOLS[protocol]
    if any(path.endswith(route) for route in PROTOCOLS.values()):
        if not path.endswith(suffix):
            raise ValueError("API 地址后缀与所选协议不一致。")
    else:
        path += suffix
    return urlunsplit((parts.scheme, parts.netloc, path, "", ""))


def configured_model(provider, values):
    if provider == "deepseek":
        model = values.get("model", DEEPSEEK_MODELS[0])
        if model not in DEEPSEEK_MODELS:
            raise ValueError("请选择 DeepSeek 模型。")
        key = values.get("key") or os.environ.get("DEEPSEEK_API_KEY", "")
        if not key:
            raise ValueError("请填写 DeepSeek API 密钥。")
        return ModelConfig(provider, "https://api.deepseek.com/responses", model, key,
                           vision=model == DEEPSEEK_MODELS[0])
    if provider == "custom":
        model = values.get("model", "")
        if not isinstance(model, str) or not model.strip() or len(model) > 150:
            raise ValueError("请填写自定义模型名称。")
        protocol = values.get("protocol", "chat")
        endpoint = model_endpoint(values.get("address", ""), protocol)
        return ModelConfig(provider, endpoint, model.strip(), values.get("key", ""), protocol,
                           values.get("vision") is True)
    raise ValueError("请选择模型接口。")


def selected_model():
    settings = load_settings()
    active = settings["active"]
    if active == "local":
        return None
    try:
        return configured_model(active, settings.get(active, {}))
    except (ValueError, TypeError, AttributeError):
        return None


def public_settings(settings=None):
    settings = settings if settings is not None else load_settings()
    deepseek, custom = settings["deepseek"], settings["custom"]
    result = {"active": settings["active"], "deepseek_models": DEEPSEEK_MODELS,
              "deepseek": {"model": deepseek.get("model", DEEPSEEK_MODELS[0]),
                           "has_key": bool(deepseek.get("key") or os.environ.get("DEEPSEEK_API_KEY"))},
              "custom": {"model": custom.get("model", ""), "address": custom.get("address", ""),
                         "protocol": custom.get("protocol", "chat"), "vision": custom.get("vision") is True,
                         "has_key": bool(custom.get("key"))}}
    return result


def provider_values(settings, payload, provider):
    existing = settings[provider]
    model = payload.get("model")
    key = payload.get("api_key", "")
    if not isinstance(key, str) or len(key) > 500 or any(not 33 <= ord(ch) <= 126 for ch in key.strip()):
        raise ValueError("API 密钥格式有误。")
    key = key.strip()
    remove = payload.get("clear_key") is True
    values = {"model": model, "key": "" if remove else (key or existing.get("key", ""))}
    if provider == "custom":
        address, protocol = payload.get("address", ""), payload.get("protocol", "chat")
        endpoint = model_endpoint(address, protocol)
        if not (key or remove) and existing.get("key"):
            old_endpoint = model_endpoint(existing.get("address", ""), existing.get("protocol", "chat"))
            if urlsplit(endpoint).netloc.lower() != urlsplit(old_endpoint).netloc.lower() or urlsplit(endpoint).scheme != urlsplit(old_endpoint).scheme:
                raise ValueError("更换 API 主机时，请重新填写密钥或勾选清除已保存密钥。")
        values.update(address=address.strip(), protocol=protocol, vision=payload.get("vision") is True)
    return values


def test_configuration(payload):
    provider = payload.get("provider")
    if provider not in ("deepseek", "custom"):
        raise ValueError("请选择要测试的接口。")
    return configured_model(provider, provider_values(load_settings(), payload, provider))


def save_settings(payload):
    provider = payload.get("provider")
    if provider not in LABELS:
        raise ValueError("请选择模型接口。")
    with LOCK:
        settings = load_settings()
        if provider != "local":
            values = provider_values(settings, payload, provider)
            configured_model(provider, values)
            settings[provider] = values
        settings["active"] = provider
        CONFIG_FILE.parent.mkdir(parents=True, exist_ok=True)
        pending = None
        try:
            with NamedTemporaryFile(mode="w", encoding="utf-8", dir=CONFIG_FILE.parent, delete=False) as stream:
                pending = Path(stream.name)
                json.dump(settings, stream, ensure_ascii=False)
            pending.replace(CONFIG_FILE)
        finally:
            if pending and pending.exists():
                pending.unlink()
        return public_settings(settings)
