---
id: "EV-SM-06"
title: "Known questions are not repeated"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["context"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/execution-domain.test.ts::EV-SM-06/07", "tests/stage-http.test.ts::EV-SM-03/16/22"]
expected: "Known or derivable facts are never asked."
---

# EV-SM-06 | Known questions are not repeated

**Pass criterion.** Known or derivable facts are never asked.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
