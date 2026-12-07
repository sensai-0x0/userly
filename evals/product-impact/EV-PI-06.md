---
id: "EV-PI-06"
title: "Evidence support follows reviewed records"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
dimension: "grounding"
tests: ["tests/impact-graph.test.ts::a reviewed PMF signal below its threshold contradicts the assumption", "tests/impact-graph.test.ts::assumptions, decisions and engineering changes are assessed against reviewed evidence"]
expected: "Assumptions, decisions and changes are SUPPORTED, PARTIAL, UNSUPPORTED or CONTRADICTORY only from reviewed, usable records, with the reason stated."
---

# EV-PI-06 | Evidence support follows reviewed records

**Pass criterion.** Assumptions, decisions and changes are SUPPORTED, PARTIAL, UNSUPPORTED or CONTRADICTORY only from reviewed, usable records, with the reason stated.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures produced through the real gate, using deterministic composition or fake providers. No participant data is involved. This contract does not cover live-model behaviour.
