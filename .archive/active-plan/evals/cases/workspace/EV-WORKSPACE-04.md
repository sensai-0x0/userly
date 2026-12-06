---
id: "EV-WORKSPACE-04"
title: "Local read-only production workspace"
description: "Local read-only production workspace. Phase controls work by keyboard. Browser requests are local read-only requests, and the packaged app does not serve source archives."
phase: "WORKSPACE"
gate: "none"
status: "implemented"
delivery_scope: "workspace"
grader: "playwright"
required: true
lane: "engineering"
spec_ids: ["WORKSPACE_UI", "GATE_POLICY"]
discover_when: ["workspace", "frontend", "evaluation"]
fixture_class: "planning_metadata_only"
test_nodeid: "tests/browser/workspace.spec.ts::test_workspace_04"
depends_on: ["WORKSPACE_UI", "GATE_POLICY"]
expected: "Phase controls work by keyboard. Browser requests are local read-only requests, and the packaged app does not serve source archives."
---

# EV-WORKSPACE-04 | Local read-only production workspace

**Scenario.** Load the production workspace at a narrow viewport, navigate with the keyboard, and inspect browser requests.

**Pass criterion.** Phase controls work by keyboard. Browser requests are local read-only requests, and the packaged app does not serve source archives.

**Evidence.** One executed Playwright test against the local production build. No participant or approval evidence.
