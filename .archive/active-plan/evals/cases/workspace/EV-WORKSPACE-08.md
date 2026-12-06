---
id: "EV-WORKSPACE-08"
title: "Scoped GitHub revision refresh"
description: "Scoped GitHub revision refresh. Two GET requests per authorised capture stay in the pinned repository. Sensitive files and symlinks are omitted. Refresh preserves both revisions and clears the proposed link when its blob changes."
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
test_nodeid: "tests/browser/workspace.spec.ts::test_workspace_08"
depends_on: ["WORKSPACE_PROJECT", "WORKSPACE_PROJECT_POLICY", "GATE_POLICY"]
expected: "Two GET requests per authorised capture stay in the pinned repository. Sensitive files and symlinks are omitted. Refresh preserves both revisions and clears the proposed link when its blob changes."
---

# EV-WORKSPACE-08 | Scoped GitHub revision refresh

**Scenario.** Authorise a commit and then a second commit of the same synthetic repository. At the GitHub HTTP boundary, return deterministic commit and tree responses with a changed checkout blob, a sensitive path and a symlink.

**Pass criterion.** Two GET requests per authorised capture stay in the pinned repository. Sensitive files and symlinks are omitted. Refresh preserves both revisions and clears the proposed link when its blob changes.

**Evidence.** One executed Playwright test against the local production build. The app runtime executes normally with only GitHub HTTP responses substituted.
