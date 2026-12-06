---
id: "EV-SM-11"
title: "User edits survive regeneration"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["documents"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-11/12"]
expected: "Regenerating a section never replaces user-authored sections."
---

# EV-SM-11 | User edits survive regeneration

**Pass criterion.** Regenerating a section never replaces user-authored sections.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
