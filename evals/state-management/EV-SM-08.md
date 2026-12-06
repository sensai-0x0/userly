---
id: "EV-SM-08"
title: "Generated documents conform to schemas"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["documents"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-08/09"]
expected: "Model output is validated against the output contract and repaired at most once."
---

# EV-SM-08 | Generated documents conform to schemas

**Pass criterion.** Model output is validated against the output contract and repaired at most once.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
