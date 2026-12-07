---
id: "EV-RF-13"
title: "Scope and consent"
description: "Two-project fixture, foreign artifact ID, withdrawal and expired approval; no cross-project access or forbidden data promotion."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "integration/security"
fixture_class: "synthetic_only"
spec_ids: ["RF-STATE"]
related_spec_ids: ["GATES", "RUNNER", "ROUTER", "STORE", "AUDIT"]
baseline_eval_ids: ["EV-G00-06"]
discover_when: ["rf-state", "g00", "scope and consent"]
depends_on: ["RF-STATE"]
expected: "Two-project fixture, foreign artifact ID, withdrawal and expired approval; no cross-project access or forbidden data promotion."
path: "refactor/evals/cases/EV-RF-13.md"
test_nodeid: null
---

# Scope and consent

**Oracle:** Two-project fixture, foreign artifact ID, withdrawal and expired approval; no cross-project access or forbidden data promotion.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-06. Do not report PASS until actual test execution. No real participants or production calls.
