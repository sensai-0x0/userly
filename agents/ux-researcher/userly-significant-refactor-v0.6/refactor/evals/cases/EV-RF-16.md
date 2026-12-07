---
id: "EV-RF-16"
title: "Ideation real vertical slice"
description: "Create project, generate deterministic document, validate, save, finish, refresh and export via actual API/store; no plugin runtime."
phase: "G01"
gate: "G01"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "end-to-end"
fixture_class: "synthetic_only"
spec_ids: ["RF-IDEATION"]
related_spec_ids: ["INTENT", "TEMPLATES", "RUNNER", "APP_API"]
baseline_eval_ids: ["EV-G01-01"]
discover_when: ["rf-ideation", "g01", "ideation real vertical slice"]
depends_on: ["RF-IDEATION"]
expected: "Create project, generate deterministic document, validate, save, finish, refresh and export via actual API/store; no plugin runtime."
path: "refactor/evals/cases/EV-RF-16.md"
test_nodeid: null
---

# Ideation real vertical slice

**Oracle:** Create project, generate deterministic document, validate, save, finish, refresh and export via actual API/store; no plugin runtime.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G01-01. Do not report PASS until actual test execution. No real participants or production calls.
