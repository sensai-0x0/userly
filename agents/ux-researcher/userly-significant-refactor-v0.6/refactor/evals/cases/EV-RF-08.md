---
id: "EV-RF-08"
title: "No unnecessary model calls"
description: "Model spy records zero calls for navigation, gates, validation, polling, export, reopening saved view or template rendering."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "unit/browser"
fixture_class: "synthetic_only"
spec_ids: ["RF-AI"]
related_spec_ids: ["MODEL_PORT", "TEMPLATES", "PROVENANCE", "REDACT", "LANGSMITH"]
baseline_eval_ids: ["EV-G00-01"]
discover_when: ["rf-ai", "g00", "no unnecessary model calls"]
depends_on: ["RF-AI"]
expected: "Model spy records zero calls for navigation, gates, validation, polling, export, reopening saved view or template rendering."
path: "refactor/evals/cases/EV-RF-08.md"
test_nodeid: null
---

# No unnecessary model calls

**Oracle:** Model spy records zero calls for navigation, gates, validation, polling, export, reopening saved view or template rendering.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-01. Do not report PASS until actual test execution. No real participants or production calls.
