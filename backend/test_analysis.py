"""Offline integration tests. No live Gemini request or API key is needed."""
import json
import os
import unittest
from unittest.mock import patch

import httpx

if __package__:
    from .main import app
else:
    from main import app


REQUEST = ("🍴 We need a one-page restaurant website with online table booking. "
           "I'll send the photos by 10 January. Please launch ASAP.")


def finding(status, topic, quote="", section="functional", **extras):
    return dict(status=status, topic=topic, quote=quote, section=section,
                **{"second_quote": "", "question": "", "deliverable": False, **extras})


def model_response(findings):
    return httpx.Response(200, json={"candidates": [{
        "finishReason": "STOP",
        "content": {"parts": [{"text": json.dumps({"findings": findings})}]},
    }]})


class AnalysisTests(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        key = patch.dict(os.environ, {"GEMINI_API_KEY": "offline-key",
                                     "GEMINI_MODEL": "gemini-3.1-flash-lite"})
        key.start()
        self.addCleanup(key.stop)
        self.api = httpx.AsyncClient(transport=httpx.ASGITransport(app=app),
                                     base_url="http://test", trust_env=False)
        self.addAsyncCleanup(self.api.aclose)
        network = patch.object(httpx, "AsyncClient", autospec=True)
        client = network.start().return_value
        client.__aenter__.return_value = client
        self.send = client.post
        self.addCleanup(network.stop)

    def post(self, text=REQUEST, consent=True):
        return self.api.post("/analyse", json={"request": text, "consent": consent})

    async def test_health_and_cors(self):
        self.assertEqual((await self.api.get("/health")).status_code, 200)
        preflight = await self.api.options("/analyse", headers={
            "Origin": "http://localhost:5174", "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "content-type",
        })
        self.assertEqual(preflight.headers["access-control-allow-origin"], "http://localhost:5174")
        self.send.assert_not_awaited()

    async def test_bad_input_never_leaves_the_backend(self):
        self.assertEqual((await self.post(consent=False)).status_code, 403)
        self.assertEqual((await self.post(consent="true")).status_code, 422)
        self.assertEqual((await self.post("  ")).status_code, 422)
        self.assertEqual((await self.post("X" * 12001)).status_code, 422)
        self.send.assert_not_awaited()

    async def test_no_key(self):
        with patch.dict(os.environ, {"GEMINI_API_KEY": ""}):
            self.assertEqual((await self.post()).status_code, 503)
        self.send.assert_not_awaited()

    async def test_restaurant(self):
        self.send.return_value = model_response([
            finding("confirmed", "Site", "one-page restaurant website", deliverable=True),
            finding("confirmed", "Booking", "online table booking", deliverable=True),
            finding("confirmed", "Photos", "I'll send the photos by 10 January",
                    "responsibilities", deliverable=True),
            finding("unclear", "Launch date", "ASAP", "deadlines",
                    question="What is the launch date?"),
            finding("missing", "Booking process", question="How should bookings be confirmed?"),
        ])
        res = await self.post()
        self.assertEqual(res.status_code, 200)
        self.assertNotIn("offline-key", res.text)
        self.assertEqual(res.headers["cache-control"], "no-store")
        args, kwargs = self.send.await_args
        self.assertNotIn("offline-key", args[0])
        self.assertEqual(kwargs["headers"]["x-goog-api-key"], "offline-key")
        self.assertEqual(kwargs["json"]["contents"][0]["parts"][0]["text"], REQUEST)
        data = res.json()
        nodes = data["nodes"]
        items = [n for n in nodes if n["type"] == "decision"]
        self.assertEqual([n["status"] for n in items], ["confirmed"] * 3 + ["unclear", "missing"])
        self.assertEqual(items[-1]["sources"], [])
        self.assertEqual([n["title"] for n in nodes if n["type"] == "deliverable"],
                         ["one-page restaurant website", "online table booking"])
        self.assertEqual(len(data["edges"]), 2)
        self.assertEqual([n["decisionId"] for n in nodes if n["type"] == "question"],
                         [items[3]["id"], items[4]["id"]])
        for item in items[:-1]:
            src = item["sources"][0]
            quoted = REQUEST.encode("utf-16-le")[2*src["start"]:2*src["end"]].decode("utf-16-le")
            self.assertEqual(quoted, src["quote"])

    async def test_fake_evidence_cannot_create_scope(self):
        self.send.return_value = model_response([
            finding("confirmed", "Login", "Add account login", deliverable=True)])
        nodes = (await self.post()).json()["nodes"]
        self.assertEqual([n["type"] for n in nodes], ["unsupported"])

    async def test_quote_must_not_hide_direct_negation(self):
        self.send.return_value = model_response([
            finding("confirmed", "Login", "login", deliverable=True)])
        nodes = (await self.post("Build a website without login.")).json()["nodes"]
        self.assertEqual([n["type"] for n in nodes], ["unsupported"])

    async def test_vague_launch_is_not_a_date(self):
        self.send.return_value = model_response([
            finding("confirmed", "Launch date", "Please launch ASAP.", "deadlines")])
        nodes = (await self.post()).json()["nodes"]
        self.assertEqual(nodes[0]["status"], "unclear")
        self.assertEqual(nodes[1]["type"], "question")

    async def test_conflicting_dates_and_exclusions(self):
        self.send.return_value = model_response([
            finding("conflict", "Launch date", "Launch 3 May", "deadlines",
                    second_quote="Launch 5 May", question="Which launch date is correct?"),
            finding("excluded", "Shop", "No shop", deliverable=True)])
        nodes = (await self.post("Launch 3 May. Launch 5 May. No shop.")).json()["nodes"]
        self.assertEqual([n["type"] for n in nodes], ["conflict", "decision", "question", "exclusion"])
        self.assertEqual(len(nodes[0]["sources"]), 2)
        self.assertEqual(nodes[1]["status"], "unclear")

    async def test_provider_errors(self):
        for code in (400, 403, 404, 429, 500):
            self.send.return_value = httpx.Response(code, text="secret upstream body")
            res = await self.post()
            self.assertIn(res.status_code, (502, 503))
            self.assertNotIn("secret upstream body", res.text)
        self.send.side_effect = httpx.ReadTimeout("interrupted")
        self.assertEqual((await self.post()).status_code, 504)

    async def test_rejects_malformed_output(self):
        for reply in [model_response([{"status": "confirmed"}]),
                      httpx.Response(200, json={"candidates": []}),
                      httpx.Response(200, text="not JSON")]:
            self.send.return_value = reply
            self.assertEqual((await self.post()).status_code, 502)


if __name__ == "__main__":
    unittest.main()
