---
id: "EV-SM-22"
title: "All six stages run end to end"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["lifecycle"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-22"]
expected: "All six documentation stages finish through the API with deterministic templates."
---

# EV-SM-22 | All six stages run end to end

**Pass criterion.** All six documentation stages finish through the API with deterministic templates.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
