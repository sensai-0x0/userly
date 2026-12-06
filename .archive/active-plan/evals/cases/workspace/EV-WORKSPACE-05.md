---
id: "EV-WORKSPACE-05"
title: "Sensai intake, sampling, and export"
description: "Sensai intake, sampling, and export. Incomplete intake keeps method output pending. A complete discovery context yields stakeholder interviews with the cited start of 24 across two segments and exports the supplied fields."
phase: "WORKSPACE"
gate: "none"
status: "implemented"
delivery_scope: "workspace"
grader: "playwright"
required: true
lane: "engineering"
spec_ids: ["WORKSPACE_PROJECT"]
discover_when: ["workspace", "frontend", "evaluation"]
fixture_class: "synthetic_only"
test_nodeid: "tests/browser/workspace.spec.ts::test_workspace_05"
depends_on: ["WORKSPACE_PROJECT"]
expected: "Incomplete intake keeps method output pending. A complete discovery context yields stakeholder interviews with the cited start of 24 across two segments and exports the supplied fields."
---

# EV-WORKSPACE-05 | Sensai intake, sampling, and export

**Scenario.** Complete a discovery intake for two synthetic audience segments, inspect the selected method and sampling calculation, and download the context.

**Pass criterion.** Incomplete intake keeps method output pending. A complete discovery context yields stakeholder interviews with the cited start of 24 across two segments and exports the supplied fields.

**Evidence.** One executed Playwright test against the local production build using synthetic data.
