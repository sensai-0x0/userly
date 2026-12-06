---
id: "EV-SM-17"
title: "Changed inputs invalidate affected artifacts"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["invalidation"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-17/18", "tests/execution-domain.test.ts::EV-SM-17/18"]
expected: "Only finished stages that read a changed input become STALE, with reasons, and their content is kept."
---

# EV-SM-17 | Changed inputs invalidate affected artifacts

**Pass criterion.** Only finished stages that read a changed input become STALE, with reasons, and their content is kept.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
