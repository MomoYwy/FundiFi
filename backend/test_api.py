"""API checks against the actual loaded prototype models, without external services."""

import json
import time
import unittest
from unittest.mock import patch

from backend import main


async def request(method, path, payload=None):
    body = json.dumps(payload).encode() if payload is not None else b""
    messages = []
    sent = False

    async def receive():
        nonlocal sent
        if not sent:
            sent = True
            return {"type": "http.request", "body": body, "more_body": False}
        return {"type": "http.disconnect"}

    async def send(message):
        messages.append(message)

    scope = {
        "type": "http", "asgi": {"version": "3.0"}, "http_version": "1.1",
        "method": method, "scheme": "http", "path": path, "raw_path": path.encode(),
        "query_string": b"", "root_path": "", "headers": [(b"content-type", b"application/json")],
        "client": ("127.0.0.1", 1), "server": ("127.0.0.1", 8000),
    }
    await main.app(scope, receive, send)
    status = next(message["status"] for message in messages if message["type"] == "http.response.start")
    response = b"".join(message.get("body", b"") for message in messages if message["type"] == "http.response.body")
    return status, json.loads(response)


class RiskApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.lifespan = main.app.router.lifespan_context(main.app)
        await self.lifespan.__aenter__()
        self.payload = {
            "wallet_address": "0x" + "a" * 40,
            "requested_amount": 1000,
            "borrow_frequency": 1,
            "repayment_velocity": 0.9,
        }

    async def asyncTearDown(self):
        await self.lifespan.__aexit__(None, None, None)

    async def test_health_and_actual_model_latency(self):
        status, health = await request("GET", "/health")
        self.assertEqual(status, 200)
        self.assertEqual(health, {"status": "ok", "models_loaded": True})
        samples = []
        for _ in range(5):
            start = time.perf_counter()
            status, result = await request("POST", "/predict-risk", self.payload)
            samples.append(time.perf_counter() - start)
            self.assertEqual(status, 200)
            self.assertGreaterEqual(result["risk_score"], 0)
            self.assertLessEqual(result["risk_score"], 1)
            self.assertIn(result["risk_category"], ("LOW", "MEDIUM", "HIGH"))
            self.assertIsInstance(result["approved"], bool)
            self.assertEqual(result["policy_version"], "fundifi-policy-v1")
            self.assertIsInstance(result["rejection_reasons"], list)
        print(f"\nIn-process ASGI inference: {len(samples)} calls; max {max(samples) * 1000:.1f} ms (not a load benchmark)")
        self.assertLess(max(samples), 2.0)

    async def test_invalid_payloads(self):
        for overrides in [
            {"wallet_address": "invalid"}, {"requested_amount": 499},
            {"requested_amount": 15001}, {"borrow_frequency": -1},
            {"borrow_frequency": 1001}, {"repayment_velocity": -0.1},
            {"repayment_velocity": 1.1},
        ]:
            with self.subTest(overrides=overrides):
                status, _ = await request("POST", "/predict-risk", {**self.payload, **overrides})
                self.assertEqual(status, 422)
        missing = dict(self.payload)
        del missing["requested_amount"]
        self.assertEqual((await request("POST", "/predict-risk", missing))[0], 422)

    async def test_missing_models_is_explicit(self):
        with patch.dict(main.models, {}, clear=True):
            self.assertEqual(await request("GET", "/health"), (200, {"status": "ok", "models_loaded": False}))
            status, result = await request("POST", "/predict-risk", self.payload)
            self.assertEqual(status, 503)
            self.assertIn("Models not loaded", result["detail"])

    async def test_inference_failure_is_explicit(self):
        with patch.object(main.models["risk"], "predict_proba", side_effect=RuntimeError("test failure")):
            status, result = await request("POST", "/predict-risk", self.payload)
            self.assertEqual(status, 500)
            self.assertEqual(result["detail"], "Risk inference failed.")


if __name__ == "__main__":
    unittest.main()
