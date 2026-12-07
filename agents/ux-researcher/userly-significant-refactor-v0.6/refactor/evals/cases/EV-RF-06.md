---
id: "EV-RF-06"
title: "Concurrent user edit"
description: "Edit a section while model generation is active; older patch cannot overwrite newer revision; diff or conflict shown."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "integration/browser"
fixture_class: "synthetic_only"
spec_ids: ["RF-RECOVER"]
related_spec_ids: ["GRAPH", "STALE", "REFRESH", "CONSENT", "APPROVAL"]
baseline_eval_ids: ["EV-G00-08"]
discover_when: ["rf-recover", "g00", "concurrent user edit"]
depends_on: ["RF-RECOVER"]
expected: "Edit a section while model generation is active; older patch cannot overwrite newer revision; diff or conflict shown."
path: "refactor/evals/cases/EV-RF-06.md"
test_nodeid: null
---

# Concurrent user edit

**Oracle:** Edit a section while model generation is active; older patch cannot overwrite newer revision; diff or conflict shown.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-08. Do not report PASS until actual test execution. No real participants or production calls.
