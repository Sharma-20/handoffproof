# HandoffProof

Before handing over a website, show evidence of what works.

A Merry Shipmas 2026 prototype by Shagun Sharma, developed with Codex assistance. This repository begins during the event; it does not reuse earlier product code. Public framework dependencies are listed in `package-lock.json`.

## Current deployment — 19 December 2026

[Try HandoffProof Cloud in ASI:One](https://asi1.ai/ai/agent1qwv9p7v0k2d49kua06jrjjnjh29k4pw48qvsnnc70whv92r8v8adgs8gxny) · [Verified cloud conversation](https://asi1.ai/shared-chat/4555c1ab-e7c4-48dc-bc28-86a170f27dd3) · [Public web demo](https://handoffproof.onrender.com/) · [Recorded walkthrough](https://sharma-20.github.io/handoffproof/demo.html).

The current chat agent **@handoffproof-cloud** runs on Agentverse's free hosted-agent service and calls the free Render browser runner. It does not depend on the developer's Mac. No paid plan was purchased. Free hosting has quotas and Render can take about a minute to wake; this is not a continuous-availability guarantee. Chat planning uses explicit rules; the web app separately supports live ASI-powered planning with consent.

Actual ASI:One → hosted agent → public Chromium verification on 19 December: **0 pass / 4 fail / 1 unverified → 4 pass / 0 fail / 1 unverified**, with four status changes. See [hosted setup and limits](agent/HOSTING.md). Earlier dated entries below describe historical local-worker deployments.

Both hackathon entries were submitted on 18 December and rechecked live on 19 December: main receipt **HANDOFFPROOF-R1**, Fetch team **ship-cb6a47fc**. UI receipts are verified; an email receipt has not been verified. Submission does not imply prize selection.

## What works in this milestone

- Paste a client message or import TXT, Markdown, HTML, DOCX, text-based PDF or EML; review the extracted text before using it.
- Enter up to five requirements, one per line; review and edit their check types and parameters.
- Run real Chromium checks against an included deliberately broken or corrected website.
- Inspect a screenshot for each completed observation and export the JSON report.
- Compare consecutive runs only when their complete check definitions match.
- Preserve `unverified` for unsupported claims and execution failures.
- Reopen saved reports and restore the last brief after refresh.
- Open a printable report with evidence and practical next steps; export JSON.
- Optionally ask ASI:One to propose checks through the documented structured-output API. Source lines and exact labels are validated before review. A missing key or invalid model response never becomes a successful AI plan.
- Run the same plan → confirmation → browser → report workflow through the Python chat bridge, with Fetch Agent Chat Protocol messages.

The one-click demo uses **explicit rules, not AI**. Custom requirements offer AI assistance with explicit consent, or local rules. The ASI:One API adapter is **verified live** with asi1-mini on synthetic requirements: it proposed the five expected checks, then real Chromium detected four failures before fixes and four passes after, preserving one unverified email-delivery requirement. A separate live ambiguous/instruction-injection brief remained unverified. The Fetch chat adapter is implemented and its SDK message schema checked; Agentverse directory registration and chat-protocol publication succeeded on 16 December. Mailbox connection and the complete live ASI:One conversation are **verified on 16 December**: DEMO → confirmation → four observed failures → RERUN AFTER → four passes, with inbox delivery unverified. A real Witlabs CHECK also returned one observed pass and one unverified requirement. The runner is **local, not Luxor**. Approved external website checks are now implemented and verified against the public Witlabs website. The public web demo is deployed at https://handoffproof.onrender.com and verified with before/after browser checks and a real Witlabs check. Both final submissions are recorded; independent adoption evidence remains limited. Submission does not establish sponsor eligibility or prize selection.

## Run

Requires Node 22.13+.

```sh
npm ci
npm run build
npx playwright install chromium
npm start
```

Open http://127.0.0.1:4387. If using an existing Chrome binary instead of downloading Chromium:

```sh
HANDOFFPROOF_CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm start
```

The browser runner starts a fresh temporary context, never your signed-in Chrome profile. Application inspection by the assistant uses Shagun Chrome as requested.

## Optional AI planning

Copy `.env.example` to `.env` and set `ASI_ONE_API_KEY` locally. `npm start` loads that file. Do not put real keys in chat, source files, screenshots or reports. The current developer console is https://asi1.ai/platform/developer (the older `/dashboard/api-keys` documentation link returned 404 on 14 December).

In the UI, optional AI assistance is unchecked by default. Select it to consent to sending that particular brief to ASI:One, then prepare and review the checks. No provider call is made by default. The model only returns data; it cannot issue browser actions or declare pass/fail. The runner receives a fixed, validated check schema. An AI proposal is not proof and still requires review.

Official API references used: https://docs.asi1.ai/documentation/build-with-asi-one/chat-completions and https://docs.asi1.ai/documentation/build-with-asi-one/structured-data . Unit adapter tests use mocked responses; separate live integration evidence is saved in `data/live-asi-verification.json`. To deliberately repeat two synthetic API calls against the running app, use `node scripts/verify-live.mjs`. This is not Agentverse transport proof.

## Fetch chat adapter

Requires Python 3.11 here (the Mac's default Python is 3.9). Install into a project-local virtual environment:

```sh
python3.11 -m venv .venv
.venv/bin/pip install -r agent/requirements-lock.txt
.venv/bin/python -m unittest discover -s agent -p 'test_*.py'
```

`agent/bridge.py` connects only to the local HTTP service and implements `HELP`, `DEMO`, `PLAN <brief>`, `CONFIRM <nonce>`, `RERUN AFTER` and `REPORT`. Approval tokens are scoped to the sender/session, expire after 30 minutes and cannot be replayed. Starting a new plan invalidates the old approval. Reports are composed from browser observations, never from a model's claims.

`agent/agent.py` supplies the actual Fetch `AgentChatProtocol` adapter, acknowledgements and message handling. The installed SDK reports AgentChatProtocol 0.3.0. To run it, configure a private `HANDOFFPROOF_AGENT_SEED`, start the web service, then run `.venv/bin/python agent/agent.py`. **Running registers/publishes agent details and its protocol**; do this only when ready to connect the Agentverse mailbox. Public directory registration was performed separately on 16 December; local tests do not register agents. A real end-to-end ASI:One conversation was verified on 16 December; the dated 18 December video is published at the walkthrough link above.

Default chat planning uses local rules. Set `HANDOFFPROOF_AGENT_PLANNER=asi` only after API access is configured; the chat introduction discloses that briefs go to ASI:One. Current chat tests cover the local workflow and isolated user confirmations. A local bridge → live HTTP service → real Chromium run also verified four failures before, four passes after, and one unverified email-delivery requirement in both runs; this does not test Agentverse transport. Screenshots remain in the operator's local workspace, so the chat does not pretend a loopback address is a public evidence link.

Official protocol guide: https://innovationlab.fetch.ai/resources/docs/examples/chat-protocol/asi-compatible-uagents .

## Demo

1. Click **Start the handover demo**. Review five proposed checks on a separate screen.
2. Click **Approve & check website**: expect four items marked Needs fixing and one Needs a person.
3. Click **Check the fixed version**: the exact same checklist runs on the prepared corrected site. Expect four Working, zero Needs fixing and one Needs a person.
4. Expand any result to see its screenshot and details. Open printable results, or start a new check. Raw JSON is under Technical details.
5. Previous checks are collapsed by default. Refresh returns to Start and restores only the requirement draft, never an unrelated report or comparison.

The two website versions are deliberately authored examples. HandoffProof does not repair the website. Choose **Add your requirements & website** to enter an approved HTTPS URL, confirm permission, and review your requirements. After changes to that site, **Recheck this website** compares the same checklist and URL. The default approved hosts are witlabs.org and www.witlabs.org; operators may configure exact staging hostnames with HANDOFFPROOF_ALLOWED_HOSTS.

## Limits

The demo uses its bundled fixture. External checks accept only operator-approved HTTPS hostnames. Requests go through a bounded fetch layer that validates and pins public IPv4 DNS answers; credentials, custom ports, private addresses, cross-origin navigation, non-GET requests and WebSockets are blocked. A blocked resource makes the observation unverified. No forms are submitted. External screenshots capture the viewport. These controls are tested but are not a security certification. Deploy the worker in a disposable container with no unrelated files, credentials or private-network access.

Local mode binds to loopback. Public mode requires HANDOFFPROOF_PUBLIC_URL (or Render’s RENDER_EXTERNAL_URL), checks Host/Origin, signs visitor cookies, isolates reports and plan ownership by visitor, and limits requests. Public reports are not discoverable across visitors. Reports are ephemeral and can disappear on a restart or hosting idle cycle; download results you need to retain. There is no durable evidence-storage service yet.

Supported checks are narrow: exact visible heading, same-page link with a visible destination, horizontal overflow at 390px, native required-field validation. A form result does not establish email delivery, backend validation, legal acceptance, accessibility compliance or security. Every report is a time-specific observation. Customer documents and credentials must not be used in public fixtures.

## Verification

```sh
HANDOFFPROOF_CHROME_PATH='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' npm test
```

Thirteen Node tests exercise actual HTTP endpoints and Chromium, including a hidden heading that must not pass, the broken/corrected comparison, screenshot artifacts, retained uncertainty, saved reports, escaped printable output, AI contract validation and request boundaries. Seven Python tests verify session isolation, confirmation replay prevention, translated demo routing, the local-service boundary and offline API-only agent construction. No outside-user adoption metrics have been collected.

## Next integration checkpoint

Fetch sponsor brief: https://innovationlab.fetch.ai/events/hackathons/merry-shipmas-2026-a-christmas-hackathon-by-nerdconf-x-fetch-ai/hackpack

Luxor browser docs: https://luxor.ai/docs/sandbox/chrome

The web app and new cloud agent are deployed on free hosting. Collect genuine outside-user feedback separately from technical QA. Luxor remains optional and unimplemented. Both UI submission receipts are verified; the email receipt remains unverified. No hosting fees have been incurred.

## Usability verification — 15 December 2026

The guided Start → Review → Results interface was exercised in Shagun Chrome. Verified original/fixed results, screenshot loading, empty input, six-line rejection, AI-consent blocking, unsupported requirements, check editing and invalid-label rejection, back/restart, refresh and saved-report reopening. The results screen was visually inspected at 390 × 844 with no horizontal overflow. Printable HTML was opened and visually inspected; PDF export was not tested. No browser console errors were captured during this session. All seven Node tests passed after the change. This is assistant-led testing against synthetic fixtures, not independent user feedback. Details: `data/ui-qa-2026-12-15.json`.

## Connection and real-site checkpoint — 16 December 2026

Agent name: **HandoffProof**. Public address:
`agent1q2pxeg2pt5nlm9fvtw92cp3xsuvxztkgqjk5cqaxdy9y4wprv7cjsycfjfa`.

The agent uses Almanac API registration only; no blockchain transaction or wallet funding is needed. Its inspector binds to loopback. Directory registration and AgentChatProtocol publication succeeded. The account mailbox is connected, the profile is available in ASI:One, and the full demo plus a real-site conversation were verified. The worker currently runs on the developer’s Mac; it is not an always-on hosted service.

In chat, send `CHECK https://witlabs.org/` followed by a newline and up to five requirements. Review the checklist and reply with its `CONFIRM` code; this also confirms your permission to test the website. `RERUN AFTER` checks the same real URL again. For the demo, it deliberately selects the authored corrected fixture.

Live real-site test: the exact heading “Get in touch.” was found, the intentionally nonexistent “HandoffProof missing-heading control” failed, and the document fit a 390px viewport. All three loaded without blocked resources. This is assistant-led technical verification, not independent adoption or evidence that Witlabs had a defect.

## Container deployment

```sh
docker build -t handoffproof .
docker run --rm -p 127.0.0.1:4387:4387 handoffproof
```

The image excludes local keys, reports, agent state, Git metadata and virtual environments. `render.yaml` describes a free web preview with daily limits and the agent disabled by default. The free web service has been deployed at https://handoffproof.onrender.com. Free Render services sleep after inactivity and lose ephemeral files; this is unsuitable for an always-on mailbox worker. Do not promise continuous agent availability on that plan. See https://render.com/docs/free.

ASI AI planning is optional; without ASI_ONE_API_KEY the public demo uses explicit local rules. Set keys only through the hosting provider’s secret environment controls with the owner’s approval. Never put keys in a repository or build argument. To run the optional agent in a suitable always-on container, set HANDOFFPROOF_RUN_AGENT=true and supply the existing private HANDOFFPROOF_AGENT_SEED. Stop the local copy first: do not run two mailbox workers with the same identity.

## Try the connected agent

Agent handle: **@handoffproof**. [Open HandoffProof in ASI:One](https://asi1.ai/ai/agent1q2pxeg2pt5nlm9fvtw92cp3xsuvxztkgqjk5cqaxdy9y4wprv7cjsycfjfa). An ASI:One login is required. Send `DEMO`, approve the returned checklist using its exact `CONFIRM` code, then send `RERUN AFTER`. Direct ASI routing mentions are handled without changing the brief. Availability currently depends on the local worker staying online.

Verified ASI report IDs: original `87094490-b989-4134-abe2-35220c4232cf`, corrected `e99e1be8-40ef-43c4-b12c-9e97662f93d2`, real Witlabs `ed775eeb-2a7f-4d93-9183-67499059af15`. These are developer-led tests, not outside users or peer feedback.

## Peer-feedback release — v2

A Merry Shipmas tester reported that a translated demo request received no reply and an unmentioned follow-up reached the default ASI assistant. V2 accepts the translated demo aliases, documents keeping HandoffProof selected as recipient, and avoids an unnecessary blocking blockchain lookup in the pinned SDK's API-only agent constructor. The translated demo was retested through ASI:One, checklist confirmation and a completed browser report (`d52dd502-de68-4ec5-b8d0-bdedf6e425a6`). Seven Python tests passed.

V2 is published in the event dashboard and linked to that review. Two qualifying reviews have been given and one received; the saved final draft still requires another review. Agent availability still depends on the Mac and network; this release does not claim always-on hosting or a completed final submission.

## Hosted handover demo — v3

[Try the public web demo](https://handoffproof.onrender.com). No login or API key is needed for the authored sample. The public service uses local rules; optional ASI API planning is not enabled on this deployment. Start the handover demo, review the agreed requirements, approve the checks, then check the corrected version. Hosted results verified four failures before and four passes after, with inbox delivery unverified. An approved Witlabs heading check also passed while delivery remained unverified. Screenshots and printable results loaded in the same visitor session.

Render's free service may take about a minute to wake after inactivity. Reports are session-scoped and temporary. The separate ASI mailbox worker still runs on the developer's Mac; this web deployment does not make it always-on. V3 is published in the event dashboard, but the final submission remains pending. Simulated developer QA is explicitly not real-user adoption or peer feedback.

### Reproduce the simulated developer scenarios

Run `node scripts/simulate-developer.mjs` (use `HANDOFFPROOF_CHROME_PATH` if Chromium is not installed). Three fictional scenarios cover an agreed brief before/after fixes, unsupported delivery/security claims, and a changed brief that must not count as a verified fix. The script uses an isolated local service and authored fixtures, with no model API calls. Results are saved to ignored `data/simulated-developer-scenarios.json`. These are automated QA results with zero human participants, not testimonials or independent user research.

## Requirements import — 18 December 2026

Upload a brief under **Add your requirements & website**, or in the optional AI demo. Files are read locally in a browser worker. Review and edit the extracted text, then choose **Use this text**. Keep 1–5 requirements, one per line. Imports never run checks or call ASI automatically. The original brief is preserved until explicit use.

Limits: 5 MB per file, 20 PDF pages, 50,000 extracted characters; the reviewed brief must fit 6,000 characters. Scans need external OCR; password-protected PDFs are rejected. PDF reading order and document tables need human review. EML imports the email body, not headers or attachments. HTML is converted to inert text. There are no direct Gmail, Drive or messaging connectors.

After `npm run build`, run `node scripts/import-qa.mjs` and open http://127.0.0.1:4410/qa in Chrome. This local-only harness exercises the actual worker and preview controls with synthetic File objects. All 17 tests passed on 18 December, including all six formats, malformed/empty/oversized files, encrypted and textless PDFs, inert HTML, explicit import and discard. This does not claim automated operating-system file-picker coverage; DOCX was separately selected through the application file picker. The harness is not served by the production app.

## Public AI activation — 18 December 2026

Live ASI:One planning is enabled on the public web app, with the key stored only in Render's server-side environment. The public workflow was tested against the real provider: five expected check types, four browser failures before the authored fixes, four passes after, and inbox delivery still unverified. A separate ambiguous/instruction-injection brief remained unverified. The browser UI also completed an actual AI plan and before/after run; that proposal conservatively left the mobile requirement unverified, yielding three verified fixes and two outstanding requirements. AI proposals may vary and must be reviewed; the quick rules demo gives the fixed five-check walkthrough. No AI result is used as a browser verdict.

V5 is published in Merry Shipmas. Final submission and the supplementary demonstration remain separate steps. Earlier dated release notes describe earlier deployment states.

## Recorded demonstration

[Watch the four-minute walkthrough](https://sharma-20.github.io/handoffproof/demo.html), or the [one-minute overview](https://sharma-20.github.io/handoffproof/handoffproof-overview.mp4). Actual screens from the 18 December ASI DEMO → CONFIRM → RERUN AFTER workflow, edited with synthetic narration. The page includes a full transcript. These are demonstration fixtures, not customer results.
