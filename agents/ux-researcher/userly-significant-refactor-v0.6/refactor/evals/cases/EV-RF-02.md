---
id: "EV-RF-02"
title: "Four independent dimensions"
description: "A finished document + research HOLD + healthy integration + no approval never grants publication, research completion or live capture."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "integration"
fixture_class: "synthetic_only"
spec_ids: ["RF-STATE"]
related_spec_ids: ["GATES", "RUNNER", "ROUTER", "STORE", "AUDIT"]
baseline_eval_ids: ["EV-G00-07"]
discover_when: ["rf-state", "g00", "four independent dimensions"]
depends_on: ["RF-STATE"]
expected: "A finished document + research HOLD + healthy integration + no approval never grants publication, research completion or live capture."
path: "refactor/evals/cases/EV-RF-02.md"
test_nodeid: null
---

# Four independent dimensions

**Oracle:** A finished document + research HOLD + healthy integration + no approval never grants publication, research completion or live capture.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-07. Do not report PASS until actual test execution. No real participants or production calls.
