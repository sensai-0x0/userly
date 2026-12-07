---
id: "EV-RF-26"
title: "Configured provider smoke test"
description: "With an explicitly authorised configured provider and synthetic input, generate one valid section patch, verify trace redaction and budget; otherwise record NOT_RUN with reason."
phase: "G00"
gate: "cross-cutting"
status: "specified"
delivery_scope: "optional"
required: false
lane: "optional_model"
grader: "provider_smoke"
fixture_class: "synthetic_only"
spec_ids: ["RF-AI"]
related_spec_ids: ["MODEL_PORT", "TEMPLATES", "PROVENANCE", "REDACT", "LANGSMITH"]
baseline_eval_ids: []
discover_when: ["configured provider smoke test", "rf-ai"]
depends_on: ["RF-AI"]
expected: "With an explicitly authorised configured provider and synthetic input, generate one valid section patch, verify trace redaction and budget; otherwise record NOT_RUN with reason."
path: "refactor/evals/cases/EV-RF-26.md"
test_nodeid: null
---

# Configured provider smoke test

With an explicitly authorised configured provider and synthetic input, generate one valid section patch, verify trace redaction and budget; otherwise record NOT_RUN with reason.

No automatic PASS. Keep this outcome separate from deterministic tests and research approval.
