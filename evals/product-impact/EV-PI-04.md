---
id: "EV-PI-04"
title: "Answers without a provider are deterministic and labelled"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
dimension: "reliability"
tests: ["tests/impact-intelligence.test.ts::without a provider, answers are deterministic, grounded and labelled as such"]
expected: "With no provider, every task returns the same grounded answer each time, marked source deterministic and untrusted."
---

# EV-PI-04 | Answers without a provider are deterministic and labelled

**Pass criterion.** With no provider, every task returns the same grounded answer each time, marked source deterministic and untrusted.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures produced through the real gate, using deterministic composition or fake providers. No participant data is involved. This contract does not cover live-model behaviour.
