---
id: "EV-SM-10"
title: "Documentation is not research completion"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
discover_when: ["readiness"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/contracts-execution.test.ts::EV-SM-10", "tests/execution-domain.test.ts::EV-SM-10", "tests/stage-http.test.ts::EV-SM-03/16/22"]
expected: "Readiness keeps documentation, research, evidence, approval and publication separate."
---

# EV-SM-10 | Documentation is not research completion

**Pass criterion.** Readiness keeps documentation, research, evidence, approval and publication separate.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
