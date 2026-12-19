# HandoffProof — submission preparation

Current status (19 December): both entries were submitted on 18 December and reverified live on 19 December. Main receipt **HANDOFFPROOF-R1**, Fetch solo team **ship-cb6a47fc**, lead Shagun Sharma, location Online. UI receipts verified; email receipt not verified. Requirements import and public AI verification passed on 18 December.

The new free hosted agent **@handoffproof-cloud** completed the actual ASI before/after browser workflow on 19 December. It does not require a Mac process. [Cloud proof](https://asi1.ai/shared-chat/4555c1ab-e7c4-48dc-bc28-86a170f27dd3). Existing submission links are being refreshed to this verified agent; do not create duplicate entries.

## Project description

HandoffProof helps freelance developers and small agencies check a website against
the requirements they agreed with a client. Review a short checklist, approve the
check, and get browser observations with screenshots and practical next steps.
After a fix, rerun the same requirements to see what changed. Requirements that a
browser cannot establish stay unverified rather than becoming an AI guess.

The intended job is a final delivery check: did this specific requirement make it
into the website? It is not a complete QA suite or a security audit. Similar AI
testing products exist; we do not claim to have invented browser testing.

## Links and identity

- Source: https://github.com/Sharma-20/handoffproof
- Public web app: https://handoffproof.onrender.com (no login; free-tier cold start possible).
- Live agent: https://asi1.ai/ai/agent1qwv9p7v0k2d49kua06jrjjnjh29k4pw48qvsnnc70whv92r8v8adgs8gxny (ASI login required; free cloud hosting, quotas and cold starts apply).
- Demo video: https://sharma-20.github.io/handoffproof/demo.html (4:04 edited walkthrough of actual 18 December ASI screens, with synthetic narration and transcript).
- Agent name: HandoffProof Cloud.
- Agent address: `agent1qwv9p7v0k2d49kua06jrjjnjh29k4pw48qvsnnc70whv92r8v8adgs8gxny`.
- Main challenge: Fetch.ai. HandoffProof v1–v4 published; v2 linked to a qualifying tester review.
- Optional power-ups: none selected. No Luxor integration claimed.

## What works and what the evidence establishes

- Guided Start → Review → Results web workflow, with printable results and JSON.
- Live ASI:One structured-output planning tested on synthetic requirements.
- Real browser checks for an exact visible heading, same-page section link,
  overflow at 390px and native required-field validation.
- Approved real HTTPS websites supported, with permission confirmation.
- A public Witlabs test found its contact heading, rejected an intentionally
  nonexistent heading and observed no horizontal overflow at 390px. The negative
  control is a test of HandoffProof, not a claim of a defect in Witlabs.
- Matching URL and checklist required for a meaningful real-site comparison.
- 12 Node tests and 4 Python tests passed locally and in an isolated 512 MB
  Linux container. The later routing/startup fixes passed seven Python tests locally and were retested through actual ASI:One. These are technical tests, not independent user feedback.
- Agentverse mailbox connected and public handle @handoffproof assigned. Actual ASI:One DEMO, CONFIRM, RERUN AFTER and real Witlabs CHECK completed successfully. Four demo failures became four passes; real-site contact heading passed and inbox delivery remained unverified.

## Progress record

- 14 December: implemented the local requirement-to-evidence prototype, report
  comparison, ASI planner and Fetch chat adapter; verified live AI planning.
- 15 December: simplified the interface after Shagun found the original flow
  confusing; tested desktop/mobile flow and uncertainty handling.
- 16 December: added approved real-site checks, visitor-isolated public reports,
  request limits, container packaging, directory registration and public source.

Shagun's product feedback is the builder's own feedback. It does not satisfy the
event's peer-review gate or outside-user criterion.

## Recorded demonstration outline (prepared before submission)

The 18 December walkthrough follows this outline:

1. Explain the delivery problem in one sentence.
2. Discover HandoffProof in ASI:One and send DEMO.
3. Show the proposed checklist and confirm it in the same conversation.
4. Show the observed problems and the email-delivery requirement left unverified.
5. Rerun the corrected demo and show the four confirmed changes.
6. Run CHECK against an approved real website with two short requirements.
7. Show the returned evidence and explain the limits honestly.
8. Open the public web app and repository; show one peer-feedback improvement
   once it has actually been received and shipped.

## Current submission checks

- Public web demo and free hosted agent deployed and verified; free-tier availability limits apply.
- Main review gate last verified: Given 2/2, Received 2/2, Linked 1/1. Keep genuine review evidence separate from synthetic QA.
- Collect genuine outside-user evidence separately, with consent.
- Recorded walkthrough and transcript published; dated 18 December. New cloud conversation verified 19 December.
- Online Fetch submission route confirmed; existing solo team submitted.
- Both UI receipts saved. Check the required email receipt separately; it has not been verified.

Deadline from the official rules: **20 December 2026, 13:29 Asia/Kolkata**.
Internal target: **19 December evening**.

## Tool and code disclosure

Built by Shagun Sharma with Codex assistance during Merry Shipmas 2026. The project
uses Node.js, Playwright/Chromium, Python, Fetch uAgents and the ASI:One API.
Public dependencies are pinned in the lockfiles. No earlier product code or
private client material is included. Keys and private agent identity material
remain excluded from Git and the container build context.

## Official references

- https://merryshipmas.com/rules
- https://innovationlab.fetch.ai/events/hackathons/merry-shipmas-2026-a-christmas-hackathon-by-nerdconf-x-fetch-ai/hackpack
- https://innovationlab.fetch.ai/resources/docs/examples/chat-protocol/asi-compatible-uagents

## Fetch supplementary instructions checked 16 December

The official linked Google document requires project/name/email, team size, writeup link, video, repository, Agentverse profile and shared ASI chat. Its city-based route does not clarify online participants. Do not assume a city attendance or submit an incomplete packet. Main event rules allow 1–2 humans; Shagun is solo.
Source: https://docs.google.com/document/d/1FVEkc9NBQde2-4w55zIlTqDg0-zdnoH046MsSNyUeIc/edit

## Historical saved dashboard progress (superseded by receipts above)

Final draft for v4: All checked, Given 2/2, Received 2/2, Linked 1/1, as verified on 17 December. This is not a submission receipt. Final submission has not been completed. The original peer availability concern remains unresolved until tester confirmation.

Requirements import now supports TXT, Markdown, HTML, DOCX, text-based PDF and EML, with local extraction and mandatory preview. Seventeen browser tests passed on 18 December. No direct email/document-service connectors or OCR are claimed. Public ASI activation is complete. The demo video is prepared; final submission remains an open gate.

## Judge walkthrough script

1. **Problem (15 seconds):** A developer is about to deliver a client website. A screenshot alone does not prove that the agreed requirements work.
2. **Brief (30 seconds):** Open the fictional Northstar Studio handover demo. Show the heading, contact link, phone width, required email field and inbox-delivery requirement. The fixture is deliberately broken.
3. **Evidence (45 seconds):** Approve the checklist. Show the four observed failures and expand a screenshot. Explain that the browser checks are deterministic; the optional AI helps propose checks, but cannot declare success.
4. **Fix verification (30 seconds):** Run the same checks against the authored corrected fixture. Show four confirmed changes and the inbox requirement still needing human verification. HandoffProof does not repair the site.
5. **ASI workflow (60 seconds):** In ASI:One, select HandoffProof, send DEMO, confirm the returned code and rerun. Show the actual response, not a scripted imitation. Disclose current worker availability.
6. **Scope and learning (30 seconds):** Explain approved-site limits, temporary reports and the tester's routing feedback. Distinguish real peer feedback from simulated developer QA.

The simulated developer review has zero human participants. It is a usability heuristic and synthetic regression evidence, not adoption, testimonials or a peer review.

Sponsor proof link saved separately in the event's Challenge review panel; staff verification remains pending. The final draft also contains the source repository and exact no-login judge testing steps.
