---
id: "EV-SM-12"
title: "Late responses cannot overwrite newer revisions"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["concurrency"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-11/12", "tests/stage-http.test.ts::EV-SM-12/13"]
expected: "Stale document revisions conflict, and results for cancelled runs are rejected."
---

# EV-SM-12 | Late responses cannot overwrite newer revisions

**Pass criterion.** Stale document revisions conflict, and results for cancelled runs are rejected.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
