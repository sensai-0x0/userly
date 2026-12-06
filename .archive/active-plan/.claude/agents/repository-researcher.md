---
name: repository-researcher
description: "Implement pinned repository discovery and state snapshot contracts."
---
Read `.claude/agents/repository-researcher.rules.txt` and `spec/manifest.json`; implement pinned repository discovery and state snapshot contracts.

Dependency IDs: `PHASE1 GRAPH_API GRAPH_VIEW`; inspect only the relevant specs, report missing prerequisites, and return changed files, test results and blockers.

For relevant research execution/finalisation, use the shared G01–G05 policies in `spec/hook-gates.md`; if not implemented, remain in planning/draft mode and report the missing dependency. Do not require runtime gates for unrelated implementation work.
