"""API-only agent construction must not depend on a reachable blockchain."""
import os
import tempfile
import unittest
from unittest.mock import patch
from agent import build_agent
from uagents.registration import AlmanacApiRegistrationPolicy
import uagents.agent as sdk_module


class StartupTests(unittest.IsolatedAsyncioTestCase):
    async def test_offline_construction_preserves_api_registration_and_restores_sdk(self):
        original = sdk_module.get_almanac_contract
        old_cwd = os.getcwd()
        with tempfile.TemporaryDirectory() as tmp, patch.dict(os.environ, {
            "HANDOFFPROOF_AGENT_SEED": "synthetic-offline-construction-test-only"
        }), patch("socket.socket.connect", side_effect=AssertionError("Unexpected network at construction")):
            try:
                os.chdir(tmp)
                agent = build_agent()
                self.assertIsInstance(agent._registration_policy, AlmanacApiRegistrationPolicy)
                self.assertIsNone(agent._almanac_contract)
                self.assertIsNotNone(agent._mailbox_client)
                self.assertIs(sdk_module.get_almanac_contract, original)
            finally:
                os.chdir(old_cwd)


if __name__ == "__main__":
    unittest.main()
