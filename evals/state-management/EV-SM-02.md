---
id: "EV-SM-02"
title: "Prohibited transitions are rejected"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["state-machine"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/contracts-execution.test.ts::EV-SM-02", "tests/execution-domain.test.ts::EV-SM-02"]
expected: "Every other state and event pair is rejected deterministically and leaves state unchanged."
---

# EV-SM-02 | Prohibited transitions are rejected

**Pass criterion.** Every other state and event pair is rejected deterministically and leaves state unchanged.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
