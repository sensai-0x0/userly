---
id: "EV-PI-01"
title: "Trace states are derived and deterministic"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
dimension: "reliability"
tests: ["tests/impact.test.ts::every scenario derives a valid, deterministic trace for each role"]
expected: "Every scenario and role yields a trace that parses against impact-1, repeats exactly, and never shows the reserved ERROR or REJECTED states."
---

# EV-PI-01 | Trace states are derived and deterministic

**Pass criterion.** Every scenario and role yields a trace that parses against impact-1, repeats exactly, and never shows the reserved ERROR or REJECTED states.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures produced through the real gate, using deterministic composition or fake providers. No participant data is involved. This contract does not cover live-model behaviour.
