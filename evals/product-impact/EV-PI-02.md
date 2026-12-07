---
id: "EV-PI-02"
title: "Generated answers are grounded"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
dimension: "grounding"
tests: ["tests/impact-intelligence.test.ts::a grounded model reply is returned as untrusted model output", "tests/impact-intelligence.test.ts::invalid, ungrounded, failing and cancelled model replies are classified and never echoed", "tests/impact-intelligence.test.ts::fabricated observations, invented IDs in text and disabled actions are ungrounded"]
expected: "A model answer is returned only when every citation and every record ID in its text resolves in the step context, every observation cites a record, and every suggested action is enabled for the caller. Otherwise it fails as UNGROUNDED_OUTPUT."
---

# EV-PI-02 | Generated answers are grounded

**Pass criterion.** A model answer is returned only when every citation and every record ID in its text resolves in the step context, every observation cites a record, and every suggested action is enabled for the caller. Otherwise it fails as UNGROUNDED_OUTPUT.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures produced through the real gate, using deterministic composition or fake providers. No participant data is involved. This contract does not cover live-model behaviour.
