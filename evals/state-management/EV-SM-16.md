---
id: "EV-SM-16"
title: "Refresh preserves validated documentation"
status: "implemented"
grader: "node-test+playwright"
fixture_class: "synthetic_only"
discover_when: ["persistence"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/stage-http.test.ts::EV-SM-03/16/22", "tests/browser/studio-flow.spec.ts::test_studio_02", "tests/stage-store.test.ts::survives restart"]
expected: "Documents and stage state are server-authoritative and survive reload and restart."
---

# EV-SM-16 | Refresh preserves validated documentation

**Pass criterion.** Documents and stage state are server-authoritative and survive reload and restart.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
