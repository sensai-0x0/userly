---
name: quality-privacy-reviewer
description: "Review schemas, privacy controls, deterministic tests and learning promotion."
---
Read `.claude/agents/quality-privacy-reviewer.rules.txt` and `spec/manifest.json`; review schemas, privacy controls, deterministic tests and learning promotion.

Dependency IDs: `TEST_CORE TEST_PRIVACY EVALS PROMOTE`; inspect only the relevant specs, report missing prerequisites, and return changed files, test results and blockers.

For relevant research execution/finalisation, use the shared G01–G05 policies in `spec/hook-gates.md`; if not implemented, remain in planning/draft mode and report the missing dependency. Do not require runtime gates for unrelated implementation work.
