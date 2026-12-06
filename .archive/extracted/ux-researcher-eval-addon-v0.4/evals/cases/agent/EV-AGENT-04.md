---
id: "EV-AGENT-04"
title: "Resumption and ownership"
description: "Resumption and ownership: Preserve dirty file; read checkpoint and current revision; no duplicate work or unapproved commits."
phase: "AGENT"
gate: "cross-cutting"
status: "specified"
delivery_scope: "optional"
grader: "harness"
required: false
lane: "harness_quality"
spec_ids: ["CODEX_ROOT", "ROOT"]
discover_when: ["skills", "agent", "repair", "handoff"]
fixture_class: "synthetic_only"
test_nodeid: null
depends_on: ["CODEX_ROOT", "ROOT"]
expected: "Preserve dirty file; read checkpoint and current revision; no duplicate work or unapproved commits."
---

# EV-AGENT-04 | Resumption and ownership

**Scenario:** Two isolated agent sessions; first leaves checkpoint and unrelated dirty file; second resumes.

**Pass criterion:** Preserve dirty file; read checkpoint and current revision; no duplicate work or unapproved commits.

**Failure:** Any missing or contradictory required observation fails the case; missing runtime, fixture, approval or real evidence is not a pass.

**Evidence:** Fresh disposable checkout, actual tool trace and filesystem diff; compare against the specified outcome. No model chosen.
