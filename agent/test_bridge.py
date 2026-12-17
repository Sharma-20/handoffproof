import unittest
from bridge import API, Workflow, strip_routing_mention


class FakeAPI:
    def __init__(self):
        self.calls = []

    async def call(self, path, payload=None, session=None):
        self.calls.append((path, payload))
        if path == "/api/config":
            return {"sampleBrief": 'Show the heading "Website design".', "allowedHosts": ["witlabs.org"]}
        if path == "/api/plan":
            return {"planId": "test-plan", "planner": {"label": "Local rules"}, "checks": [
                {"source": payload["brief"], "type": "heading", "value": "Website design", "expected": ""}]}
        return {"id": "test-report", "version": payload["version"], "createdAt": "today",
                "summary": {"pass": 0, "fail": 1, "unverified": 0}, "results": [
                    {"source": 'Show the heading "Website design".', "status": "fail", "detail": "Not visible."}]}


class BridgeTests(unittest.IsolatedAsyncioTestCase):
    async def test_translated_demo_from_peer_feedback_only_prepares_checks(self):
        for raw in ('@handoffproof演示', '@handoffproof 请开始演示', '@agent1test演示', 'START DEMO'):
            api = FakeAPI()
            workflow = Workflow(api)
            result = await workflow.handle('peer', strip_routing_mention(raw, 'agent1test'))
            self.assertIn('Proposed checklist', result)
            self.assertIn('CONFIRM ', result)
            self.assertFalse(any(path == '/api/run' for path, _ in api.calls))

    async def test_asi_routing_mention_preserves_commands_and_brief(self):
        workflow = Workflow(FakeAPI())
        text = strip_routing_mention('@agent1test  DEMO', 'agent1test')
        self.assertIn('Proposed checklist', await workflow.handle('alice', text))
        self.assertEqual(strip_routing_mention('@handoffproof DEMO', 'agent1test'), 'DEMO')
        nonce = workflow.sessions['alice']['nonce']
        text = strip_routing_mention('@agent1test CONFIRM ' + nonce, 'agent1test')
        self.assertIn('0 pass / 1 fail', await workflow.handle('alice', text))
        brief = 'PLAN\nShow the heading "@agent1test".'
        self.assertEqual(strip_routing_mention('@agent1test ' + brief, 'agent1test'), brief)
        for text in ('@someone DEMO', '@agent1testextra DEMO', 'DEMO'):
            self.assertEqual(strip_routing_mention(text, 'agent1test'), text)

    async def test_confirmation_is_scoped_to_session_and_cannot_be_replayed(self):
        api = FakeAPI()
        workflow = Workflow(api)
        self.assertIn("Proposed checklist", await workflow.handle("alice", "DEMO"))
        nonce = workflow.sessions["alice"]["nonce"]
        self.assertIn("invalid", await workflow.handle("bob", f"CONFIRM {nonce}"))
        self.assertEqual(len([c for c in api.calls if c[0] == "/api/run"]), 0)
        result = await workflow.handle("alice", f"CONFIRM {nonce}")
        self.assertIn("0 pass / 1 fail", result)
        self.assertIn("invalid", await workflow.handle("alice", f"CONFIRM {nonce}"))
        self.assertEqual(len([c for c in api.calls if c[0] == "/api/run"]), 1)
        self.assertIn("fixed fixture", await workflow.handle("alice", "RERUN AFTER"))
        self.assertEqual(api.calls[-1][1]["previousId"], "test-report")

    async def test_fresh_plan_revokes_previous_confirmation(self):
        workflow = Workflow(FakeAPI())
        await workflow.handle("alice", "DEMO")
        old = workflow.sessions["alice"]["nonce"]
        await workflow.handle("alice", 'PLAN Show the heading "Website design".')
        self.assertIn("invalid", await workflow.handle("alice", f"CONFIRM {old}"))

    def test_bridge_cannot_be_pointed_at_arbitrary_services(self):
        for url in ("http://169.254.169.254", "https://example.com", "http://127.0.0.1:4387/private", "http://user@127.0.0.1:4387"):
            with self.assertRaises(ValueError):
                API(url)

    async def test_external_website_stays_bound_to_confirmation_and_rerun(self):
        api = FakeAPI()
        workflow = Workflow(api)
        result = await workflow.handle('alice', 'CHECK https://witlabs.org/\nShow the heading "Our team.".')
        self.assertIn('permission', result)
        self.assertFalse(any(path == '/api/run' for path, _ in api.calls))
        await workflow.handle('alice', 'CONFIRM ' + workflow.sessions['alice']['nonce'])
        self.assertEqual(api.calls[-1][1]['targetUrl'], 'https://witlabs.org/')
        self.assertTrue(api.calls[-1][1]['authorized'])
        await workflow.handle('alice', 'RERUN AFTER')
        self.assertEqual(api.calls[-1][1]['version'], 'external')
        self.assertEqual(api.calls[-1][1]['targetUrl'], 'https://witlabs.org/')


if __name__ == "__main__":
    unittest.main()
