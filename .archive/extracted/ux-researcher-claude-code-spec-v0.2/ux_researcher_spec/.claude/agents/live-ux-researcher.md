---
name: live-ux-researcher
description: "Specify and implement gated live UX and friction analysis after POC approval."
---
Read `.claude/agents/live-ux-researcher.rules.txt` and `spec/manifest.json`; specify and implement gated live UX and friction analysis after POC approval.

Dependency IDs: `PHASE5 TEST_LIVE`; inspect only the relevant specs, report missing prerequisites, and return changed files, test results and blockers.

For relevant research execution/finalisation, use the shared G01–G05 policies in `spec/hook-gates.md`; if not implemented, remain in planning/draft mode and report the missing dependency. Do not require runtime gates for unrelated implementation work.
