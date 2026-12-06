---
id: "EV-WORKSPACE-10"
title: "Complete project file details"
description: "Complete project file details. Agents, skills and commands can be found by group, their source text is visible, and a file link survives reload."
phase: "WORKSPACE"
gate: "none"
status: "implemented"
delivery_scope: "workspace"
grader: "playwright"
required: true
lane: "engineering"
spec_ids: ["WORKSPACE_PLAN_FILES"]
discover_when: ["workspace", "archive", "harness"]
fixture_class: "planning_metadata_only"
test_nodeid: "tests/browser/workspace.spec.ts::test_workspace_10"
depends_on: ["WORKSPACE_PLAN_FILES"]
expected: "Agents, skills and commands can be found by group, their source text is visible, and a file link survives reload."
---

# EV-WORKSPACE-10 | Complete project file details

**Scenario.** Open the project file library, inspect a Claude agent, a Codex skill and a Claude command, then reload the command view.

**Pass criterion.** Agents, skills and commands can be found by group, their source text is visible, and a file link survives reload.
