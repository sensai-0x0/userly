---
id: "EV-SM-07"
title: "Optional context does not block"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["context"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/execution-domain.test.ts::EV-SM-06/07"]
expected: "Missing optional context becomes explicit unknowns and generation proceeds."
---

# EV-SM-07 | Optional context does not block

**Pass criterion.** Missing optional context becomes explicit unknowns and generation proceeds.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
