import asyncio
import hashlib
import hmac
import json
import os
import unittest
from unittest.mock import Mock, patch

import httpx

from fetch_users_ping import track_shipmas_user
from hosted import handle_hosted
from test_hosted import Store
from test_bridge import FakeAPI


@patch.dict(os.environ, {"MS_PROJECT_ID": "fixture", "MS_INGEST_KEY": "dummy-only"})
class CounterTests(unittest.IsolatedAsyncioTestCase):
    async def test_receipt_only_logs_status_after_response(self):
        for success, expected in [(True, "Fetch counter accepted"), (False, "Fetch counter unavailable")]:
            delivery = asyncio.get_running_loop().create_future()
            logger = Mock()
            with patch("hosted.track_shipmas_user", return_value=delivery):
                await handle_hosted(Store(), "test", "session", "msg", "HELP", logger=logger)
            logger.info.assert_not_called()
            delivery.set_result(success)
            await asyncio.sleep(0)
            logger.info.assert_called_once_with(expected)

    async def test_payload_matches_starter_and_contains_no_raw_sender(self):
        sent = []
        def capture(req):
            sent.append(req)
            return httpx.Response(204)
        sender = "fake-sender"
        self.assertTrue(await track_shipmas_user(" fake-sender ", transport=httpx.MockTransport(capture)))
        req, = sent
        self.assertEqual(req.method, "POST")
        self.assertEqual(str(req.url), "https://app.merryshipmas.com/api/v1/public/users")
        self.assertEqual(req.headers["X-MS-Ingest-Key"], "dummy-only")
        tag = hmac.new(b"dummy-only", b"fixture:fetch:fake-sender", hashlib.sha256).hexdigest()[:24]
        self.assertEqual(json.loads(req.content), {"project_id": "fixture", "channel": "fetch",
                                                  "hashed_person_id": "u_" + tag})
        self.assertNotIn(sender.encode(), req.content)

    async def test_missing_settings_or_sender_do_nothing(self):
        self.assertIsNone(track_shipmas_user(" "))
        for key in ("MS_INGEST_KEY", "MS_PROJECT_ID"):
            with patch.dict(os.environ, {key: ""}):
                self.assertIsNone(track_shipmas_user("test"))

    async def test_no_redirect_or_retry_and_no_crash_on_failure(self):
        visits = []
        def redirect(req):
            visits.append(req.url.host)
            return httpx.Response(307, headers={"Location": "https://example.org/elsewhere"})
        def offline(req):
            raise httpx.ConnectError("offline")
        for handler in (redirect, offline):
            self.assertFalse(await track_shipmas_user("test", transport=httpx.MockTransport(handler)))
        self.assertEqual(visits, ["app.merryshipmas.com"])

    async def test_no_empty_or_replayed_telemetry_and_timeout_releases_session(self):
        store = Store()
        async def send(mid, text):
            return await handle_hosted(store, "test", "chat", mid, text, lambda record: FakeAPI())
        with patch("hosted.track_shipmas_user") as ping:
            await send("0", "  ")
            ping.assert_not_called()
            with patch("hosted.Workflow.handle", side_effect=asyncio.TimeoutError):
                first = await send("1", "DEMO")
                self.assertIn("No result is confirmed", first)
            self.assertEqual(first, await send("1", "DEMO"))
            ping.assert_called_once_with("test")
            self.assertIn("Proposed checklist", await send("2", "DEMO"))
