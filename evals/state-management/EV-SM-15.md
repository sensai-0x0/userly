---
id: "EV-SM-15"
title: "No retry loops on permission failures"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["recovery", "security"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-09/14/15"]
expected: "Authorisation failures are attempted once and cannot be retried."
---

# EV-SM-15 | No retry loops on permission failures

**Pass criterion.** Authorisation failures are attempted once and cannot be retried.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
