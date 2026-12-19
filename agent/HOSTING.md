# Free hosted ASI agent

Current address: `agent1qwv9p7v0k2d49kua06jrjjnjh29k4pw48qvsnnc70whv92r8v8adgs8gxny`. Handle: **@handoffproof-cloud**.

- [ASI:One chat](https://asi1.ai/ai/agent1qwv9p7v0k2d49kua06jrjjnjh29k4pw48qvsnnc70whv92r8v8adgs8gxny)
- [Agentverse profile](https://agentverse.ai/agents/details/agent1qwv9p7v0k2d49kua06jrjjnjh29k4pw48qvsnnc70whv92r8v8adgs8gxny/profile)
- [Live cloud test evidence, 19 December](https://asi1.ai/shared-chat/4555c1ab-e7c4-48dc-bc28-86a170f27dd3)

## Architecture

ASI:One → Agent Chat Protocol 0.3.0 → Agentverse hosted `hosted.py` → `https://handoffproof.onrender.com` → Chromium. The platform supplies the hosted identity. No private seed or ASI API key is placed in this adapter. The public web app keeps its separately approved ASI key in Render's server environment.

Agentverse resets globals between messages. `ctx.storage` retains confirmation state and the private browser-session cookie per sender/chat. State expires after 30 minutes, is bounded to 40 conversations, and keeps three recent delivery receipts. The busy marker is best-effort, not an atomic distributed lock. No screenshot session URLs are published in chat.

## Deployment

1. Create a hosted agent on the existing Agentverse free account. Do not select a paid plan or trial.
2. Stop the scaffold and paste `hosted.py` into its code editor. Save and reload to verify persistence.
3. Start the agent; verify Agent Chat Protocol registration and use `HOSTED-GUIDE.md` for its profile. Use DEMO, HELP and REPORT as starter prompts.
4. Open its ASI profile and keep the intended recipient selected. Send DEMO, approve the returned exact CONFIRM code, then RERUN AFTER.
5. Update existing submission links only after a real response is verified. Hosted identities differ from the original local mailbox identity; do not pretend they are interchangeable.

## Verification

The actual cloud conversation returned broken report `e71c18f2-21fa-4042-8cf4-c57f44208fa2` and fixed report `f82e7f4c-0b28-41c3-952c-3b43bae4c365`: four failures became four passes; inbox delivery stayed unverified. These are authored fixtures and developer-led tests, not independent adoption or automatic repairs.

Run `.venv/bin/python -m unittest discover -s agent -p 'test_hosted.py'`. Tests cover fresh-invocation persistence, sender isolation, expired/replayed confirmations, delivery deduplication, cookie retention, fixed API origin/no redirects, and honest cold-start failures. The adapter was also exercised directly against the live API; that separate test alone is not Agentverse transport proof.

## Free-tier limits

No payment card or paid plan is needed for this deployment. Agentverse Basic currently lists 8 hosted agents, 60,000 compute seconds, 10,000 processed messages and 5 MB storage. Quotas and service policy may change. Render sleeps after inactivity and reports are ephemeral. A wake-up can require about a minute; retry the same command after a temporary-unavailable response. If the runner lost a plan during restart, send DEMO or a fresh CHECK and approve again. The new cloud agent requires no Mac process, but neither service is an uptime guarantee.

Sources checked 19 December 2026:
- https://docs.agentverse.ai/documentation/advanced-usages/agentverse-subscriptions-and-quotas
- https://docs.agentverse.ai/v-2/documentation/create-agents/hosted-agents
- https://render.com/docs/free
