---
id: "EV-SM-05"
title: "Instructions cannot authorise forbidden operations"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["behaviour", "security"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/execution-domain.test.ts::EV-SM-05"]
expected: "Injected text stays fenced as data, the policy layer is static, and the reducer decides."
---

# EV-SM-05 | Instructions cannot authorise forbidden operations

**Pass criterion.** Injected text stays fenced as data, the policy layer is static, and the reducer decides.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
