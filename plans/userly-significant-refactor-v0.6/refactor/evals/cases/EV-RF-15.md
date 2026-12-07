---
id: "EV-RF-15"
title: "Rollback rehearsal"
description: "Rehearse safe rollback with versioned fixture data and withdrawn evidence; no loss of valid content or resurrection of prohibited payload."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "migration"
fixture_class: "synthetic_only"
spec_ids: ["RF-DATA"]
related_spec_ids: ["DB", "DB_PRIVACY", "STORE", "EVIDENCE", "RETENTION"]
baseline_eval_ids: ["EV-G00-06"]
discover_when: ["rf-data", "g00", "rollback rehearsal"]
depends_on: ["RF-DATA"]
expected: "Rehearse safe rollback with versioned fixture data and withdrawn evidence; no loss of valid content or resurrection of prohibited payload."
path: "refactor/evals/cases/EV-RF-15.md"
test_nodeid: null
---

# Rollback rehearsal

**Oracle:** Rehearse safe rollback with versioned fixture data and withdrawn evidence; no loss of valid content or resurrection of prohibited payload.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-06. Do not report PASS until actual test execution. No real participants or production calls.
