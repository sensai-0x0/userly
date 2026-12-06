---
id: "EV-WORKSPACE-09"
title: "Archived plan and Eval add-on"
description: "Archived plan and Eval add-on. The gate and decisions documents open from Research, GATES links to GATE_POLICY, and the add-on filter exposes all 45 inherited cases."
phase: "WORKSPACE"
gate: "none"
status: "implemented"
delivery_scope: "workspace"
grader: "playwright"
required: true
lane: "engineering"
spec_ids: ["WORKSPACE_PLAN_REFERENCE"]
discover_when: ["workspace", "archive", "evaluation"]
fixture_class: "planning_metadata_only"
test_nodeid: "tests/browser/workspace.spec.ts::test_workspace_09"
depends_on: ["WORKSPACE_PLAN_REFERENCE"]
expected: "The gate and decisions documents open from Research, GATES links to GATE_POLICY, and the add-on filter exposes all 45 inherited cases."
---

# EV-WORKSPACE-09 | Archived plan and Eval add-on

**Scenario.** Browse the active plan from Research and switch the evaluation suite to the preserved add-on.

**Pass criterion.** The gate and decisions documents open from Research, GATES links to GATE_POLICY, and the add-on filter exposes all 45 inherited cases.
