---
id: "EV-SM-13"
title: "Cancellation preserves saved work"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["recovery"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-12/13"]
expected: "Cancel aborts the provider, keeps the checkpoint and discards the late result."
---

# EV-SM-13 | Cancellation preserves saved work

**Pass criterion.** Cancel aborts the provider, keeps the checkpoint and discards the late result.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
