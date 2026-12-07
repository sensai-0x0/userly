---
id: "EV-RF-10"
title: "Context inheritance"
description: "Known authorised input reused; missing optional context marked unknown; one decision-critical question when truly blocked."
phase: "G02"
gate: "G02"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "unit/contract"
fixture_class: "synthetic_only"
spec_ids: ["RF-AI"]
related_spec_ids: ["MODEL_PORT", "TEMPLATES", "PROVENANCE", "REDACT", "LANGSMITH"]
baseline_eval_ids: ["EV-G02-01"]
discover_when: ["rf-ai", "g02", "context inheritance"]
depends_on: ["RF-AI"]
expected: "Known authorised input reused; missing optional context marked unknown; one decision-critical question when truly blocked."
path: "refactor/evals/cases/EV-RF-10.md"
test_nodeid: null
---

# Context inheritance

**Oracle:** Known authorised input reused; missing optional context marked unknown; one decision-critical question when truly blocked.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G02-01. Do not report PASS until actual test execution. No real participants or production calls.
