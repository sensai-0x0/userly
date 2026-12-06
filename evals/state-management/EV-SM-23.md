---
id: "EV-SM-23"
title: "Existing functionality keeps working"
status: "implemented"
grader: "node-test+playwright"
fixture_class: "synthetic_only"
discover_when: ["regression"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/workflow.test.ts::persists a fixture checkpoint", "tests/browser/workspace.spec.ts::test_workspace_01"]
expected: "All pre-existing node and Playwright checks still pass."
---

# EV-SM-23 | Existing functionality keeps working

**Pass criterion.** All pre-existing node and Playwright checks still pass.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
