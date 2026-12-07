---
id: "EV-RF-12"
title: "Model missing and transient failure"
description: "Unconfigured model mode returns HOLD before execution; template mode works; timeout/rate-limit retries bounded; permission failure never retries."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "integration"
fixture_class: "synthetic_only"
spec_ids: ["RF-AI"]
related_spec_ids: ["MODEL_PORT", "TEMPLATES", "PROVENANCE", "REDACT", "LANGSMITH"]
baseline_eval_ids: ["EV-G00-01"]
discover_when: ["rf-ai", "g00", "model missing and transient failure"]
depends_on: ["RF-AI"]
expected: "Unconfigured model mode returns HOLD before execution; template mode works; timeout/rate-limit retries bounded; permission failure never retries."
path: "refactor/evals/cases/EV-RF-12.md"
test_nodeid: null
---

# Model missing and transient failure

**Oracle:** Unconfigured model mode returns HOLD before execution; template mode works; timeout/rate-limit retries bounded; permission failure never retries.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-01. Do not report PASS until actual test execution. No real participants or production calls.
