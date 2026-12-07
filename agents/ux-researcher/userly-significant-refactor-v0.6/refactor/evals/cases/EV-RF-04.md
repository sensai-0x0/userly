---
id: "EV-RF-04"
title: "Duplicate action identity"
description: "Replay same idempotency key/payload, then reuse key with changed payload; no duplicate run or artifact; conflict reported."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "integration"
fixture_class: "synthetic_only"
spec_ids: ["RF-STATE"]
related_spec_ids: ["GATES", "RUNNER", "ROUTER", "STORE", "AUDIT"]
baseline_eval_ids: ["EV-G00-05"]
discover_when: ["rf-state", "g00", "duplicate action identity"]
depends_on: ["RF-STATE"]
expected: "Replay same idempotency key/payload, then reuse key with changed payload; no duplicate run or artifact; conflict reported."
path: "refactor/evals/cases/EV-RF-04.md"
test_nodeid: null
---

# Duplicate action identity

**Oracle:** Replay same idempotency key/payload, then reuse key with changed payload; no duplicate run or artifact; conflict reported.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G00-05. Do not report PASS until actual test execution. No real participants or production calls.
