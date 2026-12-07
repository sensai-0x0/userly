---
id: "EV-RF-01"
title: "State transition matrix"
description: "Exhaustively exercise declared transitions/reasons and invalid pairs; invalid events leave persistent state unchanged."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "unit/property"
fixture_class: "synthetic_only"
spec_ids: ["RF-STATE"]
related_spec_ids: ["GATES", "RUNNER", "ROUTER", "STORE", "AUDIT"]
baseline_eval_ids: ["EV-G00-05"]
discover_when: ["rf-state", "g00", "state transition matrix"]
depends_on: ["RF-STATE"]
expected: "Exhaustively exercise declared transitions/reasons and invalid pairs; invalid events leave persistent state unchanged."
path: "refactor/evals/cases/EV-RF-01.md"
test_nodeid: null
---

# State transition matrix

**Oracle:** Exhaustively exercise declared transitions/reasons and invalid pairs; invalid events leave persistent state unchanged.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-05. Do not report PASS until actual test execution. No real participants or production calls.
