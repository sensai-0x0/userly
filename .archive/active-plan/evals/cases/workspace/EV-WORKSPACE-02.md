---
id: "EV-WORKSPACE-02"
title: "Implementation search and acceptance"
description: "Implementation search and acceptance. The matching contract exposes its acceptance, source path and GRAPH_API prerequisite. The unknown term shows an empty state."
phase: "WORKSPACE"
gate: "none"
status: "implemented"
delivery_scope: "workspace"
grader: "playwright"
required: true
lane: "engineering"
spec_ids: ["WORKSPACE_UI", "MAP"]
discover_when: ["workspace", "frontend", "evaluation"]
fixture_class: "planning_metadata_only"
test_nodeid: "tests/browser/workspace.spec.ts::test_workspace_02"
depends_on: ["WORKSPACE_UI", "MAP"]
expected: "The matching contract exposes its acceptance, source path and GRAPH_API prerequisite. The unknown term shows an empty state."
---

# EV-WORKSPACE-02 | Implementation search and acceptance

**Scenario.** Filter G01 by two terms from GRAPH_VIEW, open the matching result, then search for an unknown term.

**Pass criterion.** The matching contract exposes its acceptance, source path and GRAPH_API prerequisite. The unknown term shows an empty state.

**Evidence.** One executed Playwright test against the local production build. No participant or approval evidence.
