---
id: "EV-PI-07"
title: "Outcome claims are never causal by default"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
dimension: "grounding"
tests: ["tests/impact-outcomes.test.ts::a manual measurement that meets the target finishes the outcome as an association, not a cause", "tests/impact-outcomes.test.ts::a causal claim needs a reviewed controlled comparison in the same project"]
expected: "A measurement shows association unless it names an active, reviewed controlled comparison in the same project."
---

# EV-PI-07 | Outcome claims are never causal by default

**Pass criterion.** A measurement shows association unless it names an active, reviewed controlled comparison in the same project.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures produced through the real gate, using deterministic composition or fake providers. No participant data is involved. This contract does not cover live-model behaviour.
