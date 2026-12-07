---
id: "EV-RF-19"
title: "Deployment plan vs live capture"
description: "Finish deployment documentation before real deployment; no instrumentation, collection or external write authorised."
phase: "G05"
gate: "G05"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "integration"
fixture_class: "synthetic_only"
spec_ids: ["RF-EXPAND"]
related_spec_ids: ["PHASE1", "PHASE2", "PHASE3", "PHASE4", "EVENT_PLAN", "ARTIFACT_INDEX"]
baseline_eval_ids: ["EV-G05-01"]
discover_when: ["rf-expand", "g05", "deployment plan vs live capture"]
depends_on: ["RF-EXPAND"]
expected: "Finish deployment documentation before real deployment; no instrumentation, collection or external write authorised."
path: "refactor/evals/cases/EV-RF-19.md"
test_nodeid: null
---

# Deployment plan vs live capture

**Oracle:** Finish deployment documentation before real deployment; no instrumentation, collection or external write authorised.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G05-01. Do not report PASS until actual test execution. No real participants or production calls.
