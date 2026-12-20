# HandoffProof Cloud

Turn a website handoff into a reviewable checklist and real browser evidence. Hosted on Agentverse: Shagun’s Mac does not need to stay online.

## Try the demo
Send **RUN DEMO** for a complete browser check of the built-in Northstar website in one message. Send **RERUN AFTER** to check the corrected version and see what changed.

To review the checklist before running it, follow these steps.

1. Send DEMO.
2. Review the proposed checks and reply CONFIRM followed by the code shown.
3. Send RERUN AFTER to compare the authored fixed fixture.
4. Send REPORT to see the latest result, or HELP for supported commands.

The demo checks a heading, contact link destination, mobile horizontal overflow and native required-email validation. Email delivery stays UNVERIFIED. These are authored fixtures, not customer results or automatic repairs.

## Your website
Send CHECK followed by an approved HTTPS URL, then a newline and your requirements. The demo accepts only server-allowlisted websites; other domains require configuration by the operator. Review the proposed checklist before confirming. Use only sites you own or have permission to test. No login or form submission is performed.

## How it works
The ASI:One Agent Chat Protocol routes messages to this hosted uAgent. A deterministic planner prepares supported checks; the public HandoffProof API runs Chromium and returns pass/fail/unverified evidence. The web demo separately offers optional ASI-powered checklist drafting. AI suggestions never count as test evidence.

## Availability and privacy
For the Merry Shipmas user counter, this agent sends the event a project ID, the Fetch channel and a pseudonymous sender ID derived with HMAC-SHA256. The counter receives no raw sender address or message text.

Uses free Agentverse hosting and free Render hosting. Render may sleep; allow about a minute and retry after a wake-up message. Free service quotas and availability apply. Chat state expires after 30 minutes. Browser reports and screenshots are temporary; private session links are not exposed in chat. Do not send passwords, secrets or confidential requirements.

Web demo: https://handoffproof.onrender.com/
Judge guide and videos: https://sharma-20.github.io/handoffproof/demo.html
Source: https://github.com/Sharma-20/handoffproof

Merry Shipmas 2026 · Fetch/ASI:One · innovationlab

Built by Shagun Sharma with Codex assistance during Merry Shipmas 2026.

For the original local mailbox deployment, see `agent.py` and the dated repository history. The current public cloud deployment uses `hosted.py`; see [hosting instructions](HOSTING.md).
