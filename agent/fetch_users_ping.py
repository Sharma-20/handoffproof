"""Merry Shipmas Fetch counter, adapted for the async Agentverse host.

Protocol: nerdconf/shipmas-starter@0def1429, fetch-agent/fetch_users_ping.py.
Only the pseudonymous identifier, channel and project go to the event.
"""
import asyncio
import hmac
import os

import httpx

ENDPOINT = "https://app.merryshipmas.com/api/v1/public/users"
_pending = set()


async def _post_ping(payload, key, transport=None):
    try:
        async with httpx.AsyncClient(timeout=3, follow_redirects=False,
                                     transport=transport) as client:
            response = await client.post(ENDPOINT, json=payload,
                                         headers={"X-MS-Ingest-Key": key})
            return response.is_success
    except Exception:
        # Counter failures must never break chat or log credentials.
        return False


def track_shipmas_user(sender, *, transport=None):
    """Schedule once per new text turn. No keys means no tracking."""
    project = os.getenv("MS_PROJECT_ID", "").strip()
    key = os.getenv("MS_INGEST_KEY", "").strip()
    sender = sender.strip()
    if not (project and key and sender) or len(_pending) >= 32:
        return None
    try:
        loop = asyncio.get_running_loop()
    except RuntimeError:
        return None
    digest = hmac.digest(key.encode(), f"{project}:fetch:{sender}".encode(), "sha256")
    payload = {"project_id": project, "channel": "fetch",
               "hashed_person_id": "u_" + digest.hex()[:24]}
    task = loop.create_task(_post_ping(payload, key, transport))
    _pending.add(task)
    task.add_done_callback(_pending.discard)
    return task
