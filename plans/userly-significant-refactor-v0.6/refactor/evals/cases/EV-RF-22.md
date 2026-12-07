---
id: "EV-RF-22"
title: "Reconnect and real projection"
description: "Refresh during generation, reconnect after event gap and compare server projection; no fake activity or lost editor state."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "end-to-end"
fixture_class: "synthetic_only"
spec_ids: ["RF-IDEATION"]
related_spec_ids: ["INTENT", "TEMPLATES", "RUNNER", "APP_API"]
baseline_eval_ids: ["EV-G00-05"]
discover_when: ["rf-ideation", "g00", "reconnect and real projection"]
depends_on: ["RF-IDEATION"]
expected: "Refresh during generation, reconnect after event gap and compare server projection; no fake activity or lost editor state."
path: "refactor/evals/cases/EV-RF-22.md"
test_nodeid: null
---

# Reconnect and real projection

**Oracle:** Refresh during generation, reconnect after event gap and compare server projection; no fake activity or lost editor state.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-05. Do not report PASS until actual test execution. No real participants or production calls.
