"""Stateful chat workflow. Browser results come from HandoffProof, never an LLM."""
import asyncio
import json
import secrets
import time
from urllib.error import HTTPError, URLError
from urllib.parse import urlparse
from urllib.request import Request, build_opener, ProxyHandler, HTTPCookieProcessor
from http.cookiejar import CookieJar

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


class API:
    def __init__(self, base="http://127.0.0.1:4387"):
        parsed = urlparse(base)
        if parsed.scheme != "http" or parsed.hostname != "127.0.0.1" or parsed.path not in ("", "/") or parsed.username or parsed.query or parsed.fragment:
            raise ValueError("The adapter only connects to the local HandoffProof service.")
        self.base = base.rstrip("/")
        self.openers = {}

    async def call(self, path, payload=None, session=None):
        if session not in self.openers:
            if len(self.openers) >= 100:
                self.openers.pop(next(iter(self.openers)))
            self.openers[session] = build_opener(ProxyHandler({}), HTTPCookieProcessor(CookieJar()))
        opener = self.openers[session]
        def request():
            req = Request(self.base + path, data=None if payload is None else json.dumps(payload).encode(),
                          headers={"Content-Type": "application/json"})
            try:
                # Local requests must not be routed through an environment HTTP proxy.
                with opener.open(req, timeout=150) as response:
                    return json.load(response)
            except HTTPError as exc:
                try:
                    message = json.load(exc).get("error", "HandoffProof rejected this request.")
                except Exception:
                    message = "HandoffProof rejected this request."
                raise ValueError(message) from None
            except (URLError, TimeoutError):
                raise ValueError("The local HandoffProof service is unavailable. No result has been confirmed.") from None
        return await asyncio.to_thread(request)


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
                "Send DEMO for the example, or PLAN followed by up to five requirements, one per line. "
                f"Planning uses {provider}. I will show the checklist and ask you to confirm before running. "
                "For your website, send CHECK https://your-approved-site/ followed by a newline and up to five requirements. "
                "After a completed check, RERUN AFTER rechecks that website (or tests the corrected demo). "
                "REPORT repeats your latest result. HELP shows these instructions.\n"
                "In ASI:One, keep HandoffProof in the To field or use @handoffproof; removing it may route your message to your personal AI. "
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
        now = time.monotonic()
        for key in list(self.sessions):
            if now - self.sessions[key]["updated"] > 1800:
                del self.sessions[key]
        command = text.upper()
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
                      "Screenshots are saved in the operator’s local HandoffProof workspace. No public report link is available yet.",
                      "No forms were submitted; email delivery and wider security remain unverified." if report["version"] == "external" else
                      "These are authored demo fixtures, not customer results or automatic repairs. Email delivery and wider security remain unverified."])
        return "\n".join(lines)
