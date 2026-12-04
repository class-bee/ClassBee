from contextlib import ExitStack
import io
import json
from pathlib import Path
from stat import S_IMODE
import tempfile
import unittest
from unittest.mock import patch

from backend.ai import client, settings
from tests.test_extraction import visual_candidate


class ModelSettingsTests(unittest.TestCase):
    def setUp(self):
        self.cleanup = ExitStack()
        self.addCleanup(self.cleanup.close)
        directory = Path(self.cleanup.enter_context(tempfile.TemporaryDirectory()))
        self.cleanup.enter_context(patch.object(settings, "CONFIG_FILE", directory / "settings.json"))
        self.cleanup.enter_context(patch.object(settings, "OLD_FILE", directory / "vision.json"))
        self.cleanup.enter_context(patch.dict(settings.os.environ, {}, clear=True))

    def test_secrets_remain_server_side_and_custom_can_switch(self):
        public = settings.save_settings({"provider": "deepseek", "model": "deepseek-flash", "api_key": "sk-fake"})
        self.assertNotIn("sk-fake", json.dumps(public))
        self.assertEqual(S_IMODE(settings.CONFIG_FILE.stat().st_mode), 0o600)
        self.assertTrue(settings.selected_model().vision)
        settings.save_settings({"provider": "custom", "model": "example", "address": "https://api.example.test/v1",
                                "api_key": "example-fake", "protocol": "chat", "vision": True})
        self.assertEqual(settings.selected_model().endpoint, "https://api.example.test/v1/chat/completions")
        with self.assertRaises(ValueError):
            settings.save_settings({"provider": "custom", "model": "example", "address": "https://other.example.test/v1",
                                    "protocol": "chat"})
        settings.save_settings({"provider": "local"})
        self.assertIsNone(settings.selected_model())
        self.assertTrue(settings.public_settings()["deepseek"]["has_key"])
        with self.assertRaises(ValueError):
            settings.model_endpoint("http://api.example.test/v1", "chat")

    def test_deepseek_vision_and_custom_chat_requests(self):
        deepseek = settings.configured_model("deepseek", {"model": "deepseek-flash", "key": "dummy"})
        raw = {"status": "completed", "output": [{"type": "message", "content": [
            {"type": "output_text", "text": json.dumps({"candidates": [visual_candidate()]})}
        ]}]}
        with patch.object(client, "http_open", return_value=io.BytesIO(json.dumps(raw).encode())) as send:
            self.assertEqual(client.extract(b"fake-image", [], deepseek)["candidates"][0]["question_no"], "12")
            request = send.call_args.args[0]
            body = json.loads(request.data)
            self.assertEqual(request.full_url, "https://api.deepseek.com/responses")
            self.assertEqual(body["text"]["format"]["type"], "json_schema")
            self.assertEqual(body["input"][0]["content"][1]["type"], "input_image")
        custom = settings.configured_model("custom", {"model": "example", "address": "http://127.0.0.1:9900/v1/chat/completions",
                                                      "protocol": "chat", "vision": True})
        raw = {"choices": [{"finish_reason": "stop", "message": {"content": json.dumps({"candidates": []})}}]}
        with patch.object(client, "http_open", return_value=io.BytesIO(json.dumps(raw).encode())) as send:
            self.assertEqual(client.extract(b"fake-image", [], custom), {"candidates": []})
            body = json.loads(send.call_args.args[0].data)
            self.assertTrue(body["response_format"]["json_schema"]["strict"])
            self.assertEqual(body["messages"][-1]["content"][1]["type"], "image_url")
