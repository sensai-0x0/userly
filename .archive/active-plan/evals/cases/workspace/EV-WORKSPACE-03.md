---
id: "EV-WORKSPACE-03"
title: "Evaluation catalog and readiness"
description: "Evaluation catalog and readiness. Executable browser cases and planned runtime cases are distinct. The selected case shows its criterion and contract references."
phase: "WORKSPACE"
gate: "none"
status: "implemented"
delivery_scope: "workspace"
grader: "playwright"
required: true
lane: "engineering"
spec_ids: ["WORKSPACE_UI", "EVAL_GUIDE"]
discover_when: ["workspace", "frontend", "evaluation"]
fixture_class: "planning_metadata_only"
test_nodeid: "tests/browser/workspace.spec.ts::test_workspace_03"
depends_on: ["WORKSPACE_UI", "EVAL_GUIDE"]
expected: "Executable browser cases and planned runtime cases are distinct. The selected case shows its criterion and contract references."
---

# EV-WORKSPACE-03 | Evaluation catalog and readiness

**Scenario.** Open the workspace evaluation suite, navigate to G02 cases through a phase guide, and filter to one case.

**Pass criterion.** Executable browser cases and planned runtime cases are distinct. The selected case shows its criterion and contract references.

**Evidence.** One executed Playwright test against the local production build. No participant or approval evidence.
