---
id: "EV-WORKSPACE-07"
title: "Repository denial and unresolved citation"
description: "Repository denial and unresolved citation. The runtime sends no GitHub request without authorisation. The plugin-backed validator returns CITATION_UNRESOLVED for an unknown evidence ID."
phase: "WORKSPACE"
gate: "none"
status: "implemented"
delivery_scope: "workspace"
grader: "playwright"
required: true
lane: "engineering"
spec_ids: ["WORKSPACE_PROJECT", "WORKSPACE_PROJECT_POLICY", "GATE_POLICY"]
discover_when: ["workspace", "frontend", "evaluation"]
fixture_class: "synthetic_only"
test_nodeid: "tests/browser/workspace.spec.ts::test_workspace_07"
depends_on: ["WORKSPACE_PROJECT", "WORKSPACE_PROJECT_POLICY", "GATE_POLICY"]
expected: "The runtime sends no GitHub request without authorisation. The plugin-backed validator returns CITATION_UNRESOLVED for an unknown evidence ID."
---

# EV-WORKSPACE-07 | Repository denial and unresolved citation

**Scenario.** Submit a pinned repository request without authorisation. Locally validate a brief containing an evidence citation absent from its register.

**Pass criterion.** The runtime sends no GitHub request without authorisation. The plugin-backed validator returns CITATION_UNRESOLVED for an unknown evidence ID.

**Evidence.** One executed Playwright test against the local production build using synthetic data.
