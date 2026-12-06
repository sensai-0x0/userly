---
id: "EV-SM-09"
title: "Invalid output cannot finish a stage"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["documents", "state-machine"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-09/14/15", "tests/execution-domain.test.ts::guards"]
expected: "Invalid model output is never stored and the stage moves to ERROR, never FINISHED."
---

# EV-SM-09 | Invalid output cannot finish a stage

**Pass criterion.** Invalid model output is never stored and the stage moves to ERROR, never FINISHED.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
