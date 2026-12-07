---
id: "EV-PI-05"
title: "Provider failures recover safely"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
dimension: "recovery"
tests: ["tests/impact-intelligence.test.ts::invalid, ungrounded, failing and cancelled model replies are classified and never echoed", "tests/impact-intelligence.test.ts::a stale expected revision is refused before any provider call"]
expected: "Invalid, failing and cancelled replies are classified without echoing provider text. A stale revision is refused before any provider call."
---

# EV-PI-05 | Provider failures recover safely

**Pass criterion.** Invalid, failing and cancelled replies are classified without echoing provider text. A stale revision is refused before any provider call.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures produced through the real gate, using deterministic composition or fake providers. No participant data is involved. This contract does not cover live-model behaviour.
