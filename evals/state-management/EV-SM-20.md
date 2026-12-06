---
id: "EV-SM-20"
title: "Optional integrations fail safely"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["recovery"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-09/14/15", "tests/stage-http.test.ts::EV-SM-20"]
expected: "Provider failures and interrupted runs leave the workspace usable and recoverable."
---

# EV-SM-20 | Optional integrations fail safely

**Pass criterion.** Provider failures and interrupted runs leave the workspace usable and recoverable.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
