---
id: "EV-PI-07"
title: "Outcome claims are never causal"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
dimension: "grounding"
tests: ["tests/impact-outcomes.test.ts::a manual measurement that meets the target finishes the outcome as an association, not a cause", "tests/impact-outcomes.test.ts::causal claims are refused because no workflow-3 record captures a controlled comparison", "tests/impact-outcomes.test.ts::outcome payload values and future-dated measurements are refused"]
expected: "Outcome claims are association only. A causal attribution is refused, because no workflow-3 record captures a controlled comparison, and outcome payload values are not shown to operators or for research projects."
---

# EV-PI-07 | Outcome claims are never causal

**Pass criterion.** Outcome claims are association only. A causal attribution is refused, because no workflow-3 record captures a controlled comparison, and outcome payload values are not shown to operators or for research projects.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures produced through the real gate, using deterministic composition or fake providers. No participant data is involved. This contract does not cover live-model behaviour.
