---
id: "EV-RF-07"
title: "Stage profile selection"
description: "Each stage/operation uses its own profile version and schema; all forbidden tools and approval mutations rejected."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "unit/contract"
fixture_class: "synthetic_only"
spec_ids: ["RF-AI"]
related_spec_ids: ["MODEL_PORT", "TEMPLATES", "PROVENANCE", "REDACT", "LANGSMITH"]
baseline_eval_ids: ["EV-G00-01"]
discover_when: ["rf-ai", "g00", "stage profile selection"]
depends_on: ["RF-AI"]
expected: "Each stage/operation uses its own profile version and schema; all forbidden tools and approval mutations rejected."
path: "refactor/evals/cases/EV-RF-07.md"
test_nodeid: null
---

# Stage profile selection

**Oracle:** Each stage/operation uses its own profile version and schema; all forbidden tools and approval mutations rejected.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-01. Do not report PASS until actual test execution. No real participants or production calls.
