---
id: "EV-RF-23"
title: "Cutover and plugin isolation"
description: "Clean checkout starts application independently of Claude; existing functionality parity; no competing writers, dangling legacy consumers or plugin modifications."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "integration/regression"
fixture_class: "synthetic_only"
spec_ids: ["RF-CUTOVER"]
related_spec_ids: ["TEST_POC", "TEST_PRIVACY", "TEST_GATES", "CI", "PROMOTE"]
baseline_eval_ids: ["EV-G00-01"]
discover_when: ["rf-cutover", "g00", "cutover and plugin isolation"]
depends_on: ["RF-CUTOVER"]
expected: "Clean checkout starts application independently of Claude; existing functionality parity; no competing writers, dangling legacy consumers or plugin modifications."
path: "refactor/evals/cases/EV-RF-23.md"
test_nodeid: null
---

# Cutover and plugin isolation

**Oracle:** Clean checkout starts application independently of Claude; existing functionality parity; no competing writers, dangling legacy consumers or plugin modifications.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-01. Do not report PASS until actual test execution. No real participants or production calls.
