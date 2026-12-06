---
id: "EV-SM-22"
title: "All six stages run end to end"
status: "implemented"
grader: "node-test+playwright"
fixture_class: "synthetic_only"
discover_when: ["lifecycle"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-22", "tests/browser/studio-flow.spec.ts::test_studio_03"]
expected: "All six documentation stages finish through the API and in the browser with deterministic templates."
---

# EV-SM-22 | All six stages run end to end

**Pass criterion.** All six documentation stages finish through the API and in the browser with deterministic templates.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
