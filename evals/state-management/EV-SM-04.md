---
id: "EV-SM-04"
title: "Correct behaviour profile per stage"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["behaviour"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/execution-domain.test.ts::EV-SM-04"]
expected: "Each lifecycle stage resolves to exactly its own registered profile."
---

# EV-SM-04 | Correct behaviour profile per stage

**Pass criterion.** Each lifecycle stage resolves to exactly its own registered profile.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
