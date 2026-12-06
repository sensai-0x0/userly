---
id: "EV-WORKSPACE-06"
title: "Synthetic graph and draft lineage"
description: "Synthetic graph and draft lineage. The graph identifies the fixture and leaves participant evidence missing. The saved draft persists across reload and remains visible with earlier inputs after the decision changes."
phase: "WORKSPACE"
gate: "none"
status: "implemented"
delivery_scope: "workspace"
grader: "playwright"
required: true
lane: "engineering"
spec_ids: ["WORKSPACE_PROJECT", "WORKSPACE_PROJECT_POLICY"]
discover_when: ["workspace", "frontend", "evaluation"]
fixture_class: "synthetic_only"
test_nodeid: "tests/browser/workspace.spec.ts::test_workspace_06"
depends_on: ["WORKSPACE_PROJECT", "WORKSPACE_PROJECT_POLICY"]
expected: "The graph identifies the fixture and leaves participant evidence missing. The saved draft persists across reload and remains visible with earlier inputs after the decision changes."
---

# EV-WORKSPACE-06 | Synthetic graph and draft lineage

**Scenario.** Load the local sample, link a checkout file, inspect graph provenance, save a decision memo, reload, and change the decision.

**Pass criterion.** The graph identifies the fixture and leaves participant evidence missing. The saved draft persists across reload and remains visible with earlier inputs after the decision changes.

**Evidence.** One executed Playwright test against the local production build using synthetic data.
