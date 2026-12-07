---
id: "EV-RF-05"
title: "Cancel and late result"
description: "Cancel an active run and deliver its result after starting a new run; old result cannot alter current state or artifact."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "integration"
fixture_class: "synthetic_only"
spec_ids: ["RF-RECOVER"]
related_spec_ids: ["GRAPH", "STALE", "REFRESH", "CONSENT", "APPROVAL"]
baseline_eval_ids: ["EV-G00-08"]
discover_when: ["rf-recover", "g00", "cancel and late result"]
depends_on: ["RF-RECOVER"]
expected: "Cancel an active run and deliver its result after starting a new run; old result cannot alter current state or artifact."
path: "refactor/evals/cases/EV-RF-05.md"
test_nodeid: null
---

# Cancel and late result

**Oracle:** Cancel an active run and deliver its result after starting a new run; old result cannot alter current state or artifact.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-08. Do not report PASS until actual test execution. No real participants or production calls.
