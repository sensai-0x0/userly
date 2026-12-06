---
id: "EV-SM-21"
title: "Accessible UI states"
status: "implemented"
grader: "node-test+playwright"
fixture_class: "synthetic_only"
discover_when: ["accessibility"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/browser/studio.spec.ts::test_studio_01", "tests/browser/studio-flow.spec.ts::test_studio_02", "tests/workspace-view-model.test.ts::announcement"]
expected: "State views pass axe with no serious violations, and announcements change only on state or reason."
---

# EV-SM-21 | Accessible UI states

**Pass criterion.** State views pass axe with no serious violations, and announcements change only on state or reason.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
