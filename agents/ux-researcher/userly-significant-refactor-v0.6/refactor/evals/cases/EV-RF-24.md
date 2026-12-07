---
id: "EV-RF-24"
title: "Integration fallback"
description: "Optional provider unavailable or scope denied; local documentation remains usable; healthy status never implies permission."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "integration/browser"
fixture_class: "synthetic_only"
spec_ids: ["RF-EXPAND"]
related_spec_ids: ["PHASE1", "PHASE2", "PHASE3", "PHASE4", "EVENT_PLAN", "ARTIFACT_INDEX"]
baseline_eval_ids: ["EV-G00-07"]
discover_when: ["rf-expand", "g00", "integration fallback"]
depends_on: ["RF-EXPAND"]
expected: "Optional provider unavailable or scope denied; local documentation remains usable; healthy status never implies permission."
path: "refactor/evals/cases/EV-RF-24.md"
test_nodeid: null
---

# Integration fallback

**Oracle:** Optional provider unavailable or scope denied; local documentation remains usable; healthy status never implies permission.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-07. Do not report PASS until actual test execution. No real participants or production calls.
