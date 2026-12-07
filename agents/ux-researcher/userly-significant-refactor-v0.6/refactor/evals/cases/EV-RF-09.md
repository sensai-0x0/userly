---
id: "EV-RF-09"
title: "Invalid model output"
description: "Malformed, unknown-field or invalid-evidence patch never marks FINISHED; bounded targeted repair; valid earlier revision retained."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "unit/integration"
fixture_class: "synthetic_only"
spec_ids: ["RF-AI"]
related_spec_ids: ["MODEL_PORT", "TEMPLATES", "PROVENANCE", "REDACT", "LANGSMITH"]
baseline_eval_ids: ["EV-G00-03"]
discover_when: ["rf-ai", "g00", "invalid model output"]
depends_on: ["RF-AI"]
expected: "Malformed, unknown-field or invalid-evidence patch never marks FINISHED; bounded targeted repair; valid earlier revision retained."
path: "refactor/evals/cases/EV-RF-09.md"
test_nodeid: null
---

# Invalid model output

**Oracle:** Malformed, unknown-field or invalid-evidence patch never marks FINISHED; bounded targeted repair; valid earlier revision retained.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-03. Do not report PASS until actual test execution. No real participants or production calls.
