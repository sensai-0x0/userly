---
id: "EV-PI-03"
title: "Context is relevant, bounded and redacted"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
dimension: "context_relevance"
tests: ["tests/impact-intelligence.test.ts::step context is bounded, scoped and carries no evidence summaries, consent authorities or payloads", "tests/impact-intelligence.test.ts::oversized context is truncated within its limits and says so"]
expected: "Step context holds only this project's states, headers, evidence IDs and reviewed findings within its limits. It never holds evidence summaries, consent authorities, payloads or code paths."
---

# EV-PI-03 | Context is relevant, bounded and redacted

**Pass criterion.** Step context holds only this project's states, headers, evidence IDs and reviewed findings within its limits. It never holds evidence summaries, consent authorities, payloads or code paths.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures produced through the real gate, using deterministic composition or fake providers. No participant data is involved. This contract does not cover live-model behaviour.
