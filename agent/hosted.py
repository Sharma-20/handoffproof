"""Agentverse-hosted adapter. No private seed or model key is required here.
Deploy with fetch_users_ping.py. Agentverse supplies the global agent.
Browser checks run through the existing public Render service, with isolated cookies.
"""
import asyncio
import hashlib
import secrets
import time
from urllib.parse import urlparse
import httpx
from fetch_users_ping import track_shipmas_user
from uagents import Context, Protocol
from uagents_core.contrib.protocols.chat import ChatMessage, ChatAcknowledgement, TextContent, chat_protocol_spec

PUBLIC_API = "https://handoffproof.onrender.com"

DEMO_REQUESTS = {"DEMO", "START DEMO", "RUN DEMO", "PLEASE START THE DEMO", "演示", "开始演示", "請開始演示", "请开始演示"}


def strip_routing_mention(text, address, handle="handoffproof"):
    """ASI:One prefixes direct messages with the selected agent's @address."""
    text = text.strip()
    for mention in (address, handle):
        prefix = "@" + mention
        if text.startswith(prefix):
            remainder = text[len(prefix):]
            if not remainder or remainder[0].isspace() or remainder.upper() in DEMO_REQUESTS:
                return remainder.strip()
    return text


class Workflow:
    def __init__(self, api, planner="rules"):
        if planner not in ("rules", "asi"):
            raise ValueError("Unknown planner.")
        self.api, self.planner = api, planner
        self.sessions = {}
        self.busy = set()

    def help(self):
        provider = "ASI:One (the brief is sent to its API)" if self.planner == "asi" else "local rules (no language-model call)"
        return ("HandoffProof checks a website against agreed requirements and returns browser evidence. "
                "Try the included Northstar demo or an approved public website you own or may test.\n\n"
                "Send RUN DEMO to check the built-in Northstar site now. Send DEMO to review first, or PLAN followed by up to five requirements, one per line. "
                f"Planning uses {provider}. I will show the checklist and ask you to confirm before running. "
                "For your website, send CHECK https://your-approved-site/ followed by a newline and up to five requirements. "
                "After a completed check, RERUN AFTER rechecks that website (or tests the corrected demo). "
                "REPORT repeats your latest result. HELP shows these instructions.\n"
                "In ASI:One, keep HandoffProof in the To field or use @handoffproof-cloud; removing it may route your message to your personal AI. "
                "Use synthetic or approved requirements; do not send credentials or private client data.")

    async def handle(self, session, text):
        if not isinstance(text, str) or len(text) > 6100:
            return "Send up to five requirements in 6,000 characters or less."
        if session in self.busy:
            return "Your previous request is still running. Please wait for its result."
        self.busy.add(session)
        try:
            return await self._handle(session, text.strip())
        except Exception as exc:
            return str(exc) if isinstance(exc, ValueError) else "The check could not complete. No successful result has been claimed. Try again."
        finally:
            self.busy.discard(session)

    async def _handle(self, session, text):
        # Bound retained conversation data; a restart intentionally loses chat state.
        now = time.time()
        for key in list(self.sessions):
            if now - self.sessions[key]["updated"] > 1800:
                del self.sessions[key]
        command = text.upper()
        if command == "RUN DEMO":
            # Only the fixed, public sample can run in one turn. No custom target or brief.
            self.sessions.pop(session, None)
            checks = [
                dict(source='Show the heading "Website design".', type="heading", value="Website design", expected=""),
                dict(source='The link "Request a quote" should open #contact.', type="anchor", value="Request a quote", expected="#contact"),
                dict(source='The page must have no horizontal overflow at 390px mobile width.', type="mobile", value="", expected=""),
                dict(source='The "Email" field must reject an empty value.', type="required", value="Email", expected=""),
                dict(source="Quote requests must arrive in the owner's inbox.", type="unverified", value="", expected=""),
            ]
            report = await self.api.call("/api/run", {"version": "broken", "checks": checks, "confirmed": True}, session=session)
            if len(self.sessions) >= 100:
                del self.sessions[next(iter(self.sessions))]
            self.sessions[session] = {"plan": {"checks": checks, "planId": None}, "nonce": None,
                                      "report": report, "updated": now, "target": None}
            return self.describe(report) + "\nSend RERUN AFTER to check the corrected Northstar site."
        if command in DEMO_REQUESTS:
            command = "DEMO"
        if command in ("", "HELP", "START", "HI", "HELLO"):
            return self.help()
        state = self.sessions.get(session)
        if command == "DEMO" or command.startswith("PLAN\n") or command.startswith("PLAN ") or command.startswith("CHECK "):
            target = None
            if command.startswith("CHECK "):
                first, separator, brief = text.partition("\n")
                if not separator or not brief.strip():
                    return 'Send CHECK https://your-approved-site/ then a newline and your requirements, for example: Show the heading "Your exact heading".'
                target = first[6:].strip()
                parsed = urlparse(target)
                config = await self.api.call("/api/config", session=session)
                if parsed.scheme != "https" or parsed.hostname not in config.get("allowedHosts", []) or parsed.username or parsed.password or parsed.port:
                    return "Use an approved HTTPS website: " + ", ".join(config.get("allowedHosts", []))
            else:
                brief = (await self.api.call("/api/config", session=session))["sampleBrief"] if command == "DEMO" else text[5:].strip()
            # Invalidate the previous pending confirmation even if planning fails.
            self.sessions.pop(session, None)
            plan = await self.api.call("/api/plan", {"brief": brief, "mode": self.planner, "allowAI": self.planner == "asi"}, session=session)
            nonce = secrets.token_hex(4)
            if len(self.sessions) >= 100:
                del self.sessions[next(iter(self.sessions))]
            self.sessions[session] = {"plan": plan, "nonce": nonce, "report": None, "updated": now, "target": target}
            checks = []
            for i, c in enumerate(plan["checks"], 1):
                checks.append(f'{i}. {c["source"]}\n   Check: {c["type"]}; exact label: {c["value"] or "—"}; destination: {c["expected"] or "—"}.')
            return (f'Proposed checklist · {plan["planner"]["label"]}\n\n' + "\n".join(checks) +
                    "\n\nOnly these narrow browser observations will be checked. Unverified items need separate evidence. "
                    f"Website: {target or 'Northstar original demo'}. "
                    f"To approve this exact checklist{' and confirm you own this website or have permission to test it' if target else ''}, reply CONFIRM {nonce}. "
                    "To change requirements, send a fresh PLAN.")
        if command.startswith("CONFIRM "):
            if not state or not state.get("nonce") or text.split(maxsplit=1)[1] != state["nonce"]:
                return "That confirmation is invalid or expired. Send DEMO or PLAN to prepare a fresh checklist."
            report = await self.api.call("/api/run", {"checks": state["plan"]["checks"], "planId": state["plan"]["planId"],
                                                     "version": "external" if state.get("target") else "broken", "targetUrl": state.get("target"),
                                                     "authorized": bool(state.get("target")), "confirmed": True}, session=session)
            state.update(report=report, nonce=None, updated=now)
            return self.describe(report)
        if command == "RERUN AFTER":
            if not state or not state.get("report"):
                return "First prepare and confirm a checklist with DEMO or PLAN."
            report = await self.api.call("/api/run", {"checks": state["plan"]["checks"], "planId": state["plan"]["planId"],
                                                     "version": "external" if state.get("target") else "fixed", "targetUrl": state.get("target"),
                                                     "authorized": bool(state.get("target")), "confirmed": True, "previousId": state["report"]["id"]}, session=session)
            state.update(report=report, updated=now)
            return self.describe(report)
        if command == "REPORT":
            return self.describe(state["report"]) if state and state.get("report") else "No completed report in this session yet. Send DEMO to begin."
        return self.help()

    @staticmethod
    def describe(report):
        counts = report["summary"]
        target = report.get("target") if report["version"] == "external" else f'{report["version"]} fixture'
        lines = [f'HandoffProof · {target} · {report["createdAt"]}',
                 f'{counts["pass"]} pass / {counts["fail"]} fail / {counts["unverified"]} unverified', ""]
        for r in report["results"]:
            lines.append(f'{r["status"].upper()}: {r["source"]}\n{r["detail"]}')
        cmp = report.get("comparison")
        if cmp:
            lines.append(f'Comparison: {len(cmp["changes"])} status changes.' if cmp["comparable"] else cmp["reason"])
        lines.extend(["", f'Report ID: {report["id"]}',
                      "Screenshots are stored temporarily by the hosted browser runner. This chat does not expose its private session links.",
                      "No forms were submitted; email delivery and wider security remain unverified." if report["version"] == "external" else
                      "These are authored demo fixtures, not customer results or automatic repairs. Email delivery and wider security remain unverified."])
        return "\n".join(lines)


class HostedAPI:
    def __init__(self, record, transport=None):
        self.record = record
        self.transport = transport

    async def call(self, path, payload=None, session=None):
        if path not in ("/health", "/api/config", "/api/plan", "/api/run"):
            raise ValueError("Unsupported HandoffProof API route.")
        headers = {"Content-Type": "application/json"}
        cookie = self.record.get("cookie")
        if cookie:
            headers["Cookie"] = "hp_session=" + cookie
        try:
            async with httpx.AsyncClient(timeout=90, follow_redirects=False, transport=self.transport) as client:
                response = await client.request("GET" if payload is None else "POST", PUBLIC_API + path,
                                                headers=headers, json=payload)
            new_cookie = response.cookies.get("hp_session")
            if new_cookie:
                self.record["cookie"] = new_cookie
            if "application/json" not in response.headers.get("content-type", ""):
                raise ValueError("The free browser runner is waking up. Please try the same command again in about a minute. No check result is confirmed.")
            data = response.json()
            if not response.is_success:
                raise ValueError(data.get("error", "The browser runner could not complete this request."))
            return data
        except httpx.HTTPError:
            raise ValueError("The free browser runner is temporarily unavailable or waking up. Retry in about a minute; no successful result has been claimed.") from None


def session_key(sender, session):
    return hashlib.sha256((sender + ":" + str(session)).encode()).hexdigest()


async def handle_hosted(storage, sender, session, message_id, text, api_factory=HostedAPI, logger=None):
    key = session_key(sender, session)
    # One bounded document avoids unbounded receipt keys in free Agent Storage.
    records = storage.get("handoffproof_sessions") or {}
    now = time.time()
    records = {k:v for k,v in records.items() if now - v.get("updated", 0) < 1800}
    record = records.get(key) or {"updated": now, "receipts": {}}
    receipts = record.get("receipts", {})
    if str(message_id) in receipts:
        return receipts[str(message_id)]
    if record.get("busy_until", 0) > now:
        return "Your previous check is still running. Please wait for its result."
    record["busy_until"] = now + 180
    record["updated"] = now
    records[key] = record
    if len(records) > 40:
        oldest = min((k for k in records if k != key), key=lambda k: records[k]["updated"])
        del records[oldest]
    storage.set("handoffproof_sessions", records)
    workflow = Workflow(api_factory(record))
    if record.get("state"):
        workflow.sessions[key] = record["state"]
    try:
        if text.strip():
            delivery = track_shipmas_user(sender)
            if logger is not None and delivery is not None:
                def receipt(task):
                    if not task.cancelled():
                        logger.info("Fetch counter accepted" if task.result() else "Fetch counter unavailable")
                delivery.add_done_callback(receipt)
        try:
            result = await asyncio.wait_for(workflow.handle(key, text), timeout=15)
        except asyncio.TimeoutError:
            result = ("The browser runner took longer than 15 seconds. No result is confirmed. "
                      "If it was waking up, retry in a minute with DEMO or a new PLAN.")
        record["state"] = workflow.sessions.get(key)
        # Keep the last three responses; avoid retaining large unbounded chat history.
        receipts[str(message_id)] = result
        while len(receipts) > 3:
            del receipts[next(iter(receipts))]
        record["receipts"] = receipts
        return result
    finally:
        record.pop("busy_until", None)
        record["updated"] = time.time()
        # Merge other conversations that may have completed while this call waited.
        current = storage.get("handoffproof_sessions") or {}
        current[key] = record
        storage.set("handoffproof_sessions", current)


def attach_protocol(hosted_agent):
    protocol = Protocol(spec=chat_protocol_spec)

    @protocol.on_message(ChatMessage)
    async def message(ctx: Context, sender: str, msg: ChatMessage):
        await ctx.send(sender, ChatAcknowledgement(acknowledged_msg_id=msg.msg_id))
        text = "\n".join(block.text for block in msg.content if isinstance(block, TextContent))
        text = strip_routing_mention(text, ctx.agent.address, "handoffproof-cloud")
        result = await handle_hosted(ctx.storage, sender, ctx.session, msg.msg_id, text, logger=ctx.logger)
        await ctx.send(sender, ChatMessage(content=[TextContent(type="text", text=result)]))

    @protocol.on_message(ChatAcknowledgement)
    async def acknowledge(ctx: Context, sender: str, msg: ChatAcknowledgement):
        pass

    hosted_agent.include(protocol, publish_manifest=True)


if "agent" in globals():
    attach_protocol(agent)
