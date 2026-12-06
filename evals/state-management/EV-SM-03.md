---
id: "EV-SM-03"
title: "INACTIVE never invokes a model"
status: "implemented"
grader: "node-test+playwright"
fixture_class: "synthetic_only"
discover_when: ["state-machine", "efficiency"]
depends_on: ["ADR-0003", "DOCUMENT-LIFECYCLE"]
tests: ["tests/execution-domain.test.ts::EV-SM-03", "tests/stage-http.test.ts::EV-SM-03/16/22", "tests/browser/studio-flow.spec.ts::test_studio_02"]
expected: "No reachable INACTIVE state emits a provider invocation, and navigation never starts a run."
---

# EV-SM-03 | INACTIVE never invokes a model

**Pass criterion.** No reachable INACTIVE state emits a provider invocation, and navigation never starts a run.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures, using deterministic templates or a fake provider. No participant data is involved. This contract does not cover live-model behaviour.
