---
id: "EV-PI-01"
title: "Trace states are derived, deterministic and agree with the gate"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
dimension: "reliability"
tests: ["tests/impact.test.ts::every scenario derives a valid, deterministic trace for each role", "tests/impact.test.ts::the trace agrees with the gate when expired consent makes reviewed work unusable"]
expected: "Every scenario and role yields a trace that parses against impact-1, repeats exactly, and never shows the reserved ERROR or REJECTED states. An action is never enabled, and a step never finished, when the gate would hold it for unusable inputs or consent."
---

# EV-PI-01 | Trace states are derived, deterministic and agree with the gate

**Pass criterion.** Every scenario and role yields a trace that parses against impact-1, repeats exactly, and never shows the reserved ERROR or REJECTED states. An action is never enabled, and a step never finished, when the gate would hold it for unusable inputs or consent.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures produced through the real gate, using deterministic composition or fake providers. No participant data is involved. This contract does not cover live-model behaviour.
