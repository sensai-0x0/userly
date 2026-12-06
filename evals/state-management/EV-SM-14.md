---
id: "EV-SM-14"
title: "Bounded transient retries"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["recovery"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-09/14/15", "tests/contracts-execution.test.ts::holds and cancellation"]
expected: "Transient failures retry with backoff within the attempt budget, then stop."
---

# EV-SM-14 | Bounded transient retries

**Pass criterion.** Transient failures retry with backoff within the attempt budget, then stop.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
