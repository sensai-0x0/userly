---
id: "EV-RF-17"
title: "Six stages same engine"
description: "Exercise all six views using same action dispatcher with schema-valid fixture inputs; verify output sections, no global sequential barrier."
phase: "G02"
gate: "G02"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "end-to-end"
fixture_class: "synthetic_only"
spec_ids: ["RF-EXPAND"]
related_spec_ids: ["PHASE1", "PHASE2", "PHASE3", "PHASE4", "EVENT_PLAN", "ARTIFACT_INDEX"]
baseline_eval_ids: ["EV-G02-01"]
discover_when: ["rf-expand", "g02", "six stages same engine"]
depends_on: ["RF-EXPAND"]
expected: "Exercise all six views using same action dispatcher with schema-valid fixture inputs; verify output sections, no global sequential barrier."
path: "refactor/evals/cases/EV-RF-17.md"
test_nodeid: null
---

# Six stages same engine

**Oracle:** Exercise all six views using same action dispatcher with schema-valid fixture inputs; verify output sections, no global sequential barrier.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G02-01. Do not report PASS until actual test execution. No real participants or production calls.
