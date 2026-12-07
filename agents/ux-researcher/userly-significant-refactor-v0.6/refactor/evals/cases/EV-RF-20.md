---
id: "EV-RF-20"
title: "Targeted stale propagation"
description: "Change an upstream or downstream evidence revision; only dependent sections/stages stale; history and unrelated artifacts unchanged; no generation loop."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "property/integration"
fixture_class: "synthetic_only"
spec_ids: ["RF-RECOVER"]
related_spec_ids: ["GRAPH", "STALE", "REFRESH", "CONSENT", "APPROVAL"]
baseline_eval_ids: ["EV-G00-08"]
discover_when: ["rf-recover", "g00", "targeted stale propagation"]
depends_on: ["RF-RECOVER"]
expected: "Change an upstream or downstream evidence revision; only dependent sections/stages stale; history and unrelated artifacts unchanged; no generation loop."
path: "refactor/evals/cases/EV-RF-20.md"
test_nodeid: null
---

# Targeted stale propagation

**Oracle:** Change an upstream or downstream evidence revision; only dependent sections/stages stale; history and unrelated artifacts unchanged; no generation loop.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-08. Do not report PASS until actual test execution. No real participants or production calls.
