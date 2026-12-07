---
id: "EV-RF-14"
title: "Preserve historical data"
description: "Migrate representative legacy states/drafts; preserve stable IDs, lineage, user text and unknowns; do not infer FINISHED from draft."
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
baseline_eval_ids: ["EV-G00-08"]
discover_when: ["rf-data", "g00", "preserve historical data"]
depends_on: ["RF-DATA"]
expected: "Migrate representative legacy states/drafts; preserve stable IDs, lineage, user text and unknowns; do not infer FINISHED from draft."
path: "refactor/evals/cases/EV-RF-14.md"
test_nodeid: null
---

# Preserve historical data

**Oracle:** Migrate representative legacy states/drafts; preserve stable IDs, lineage, user text and unknowns; do not infer FINISHED from draft.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-08. Do not report PASS until actual test execution. No real participants or production calls.
