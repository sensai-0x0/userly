---
id: "EV-SM-19"
title: "Project isolation"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["security"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-19", "tests/stage-store.test.ts::meets the stage store contract"]
expected: "Unscoped credentials, other projects and foreign run IDs are refused."
---

# EV-SM-19 | Project isolation

**Pass criterion.** Unscoped credentials, other projects and foreign run IDs are refused.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
