---
id: "EV-SM-18"
title: "Unrelated artifacts remain unchanged"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["invalidation"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-17/18", "tests/execution-domain.test.ts::EV-SM-17/18"]
expected: "Stages that never read the changed input stay FINISHED."
---

# EV-SM-18 | Unrelated artifacts remain unchanged

**Pass criterion.** Stages that never read the changed input stay FINISHED.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
