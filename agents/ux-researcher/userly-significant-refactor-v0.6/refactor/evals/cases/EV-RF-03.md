---
id: "EV-RF-03"
title: "Atomic checkpoint promotion"
description: "Inject failure during artifact/checkpoint/outbox commit; no partially promoted stage or lost last valid revision."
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
baseline_eval_ids: ["EV-G00-05"]
discover_when: ["rf-state", "g00", "atomic checkpoint promotion"]
depends_on: ["RF-STATE"]
expected: "Inject failure during artifact/checkpoint/outbox commit; no partially promoted stage or lost last valid revision."
path: "refactor/evals/cases/EV-RF-03.md"
test_nodeid: null
---

# Atomic checkpoint promotion

**Oracle:** Inject failure during artifact/checkpoint/outbox commit; no partially promoted stage or lost last valid revision.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-05. Do not report PASS until actual test execution. No real participants or production calls.
