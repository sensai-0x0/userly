---
id: "EV-SM-01"
title: "Permitted transitions succeed"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["state-machine"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/contracts-execution.test.ts::EV-SM-01", "tests/execution-domain.test.ts::EV-SM-01"]
expected: "Every permitted primary and ACTIVE transition succeeds and lands on its declared state."
---

# EV-SM-01 | Permitted transitions succeed

**Pass criterion.** Every permitted primary and ACTIVE transition succeeds and lands on its declared state.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
