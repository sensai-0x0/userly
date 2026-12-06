---
id: "EV-WORKSPACE-01"
title: "Phase links and gate guidance"
description: "Phase links and gate guidance. The selected phase and scope match the route, and G05 stays labelled Post-POC."
phase: "WORKSPACE"
gate: "none"
status: "implemented"
delivery_scope: "workspace"
grader: "playwright"
required: true
lane: "engineering"
spec_ids: ["WORKSPACE_UI", "MAP", "GATE_POLICY"]
discover_when: ["workspace", "frontend", "evaluation"]
fixture_class: "planning_metadata_only"
test_nodeid: "tests/browser/workspace.spec.ts::test_workspace_01"
depends_on: ["WORKSPACE_UI", "MAP", "GATE_POLICY"]
expected: "The selected phase and scope match the route, and G05 stays labelled Post-POC."
---

# EV-WORKSPACE-01 | Phase links and gate guidance

**Scenario.** Open G05 directly, navigate to G02, and go back. Verify that an unknown route opens G01.

**Pass criterion.** The selected phase and scope match the route, and G05 stays labelled Post-POC.

**Evidence.** One executed Playwright test against the local production build. No participant or approval evidence.
