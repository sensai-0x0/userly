---
id: "EV-SM-24"
title: "Stream recovery after restart"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
depends_on: ["ADR-0003", "BE-08"]
tests: ["tests/llm-http.test.ts::a disabled process replays committed events"]
---

# Stream recovery after restart

Committed model events replay under the new credential after reopening the workflow database.
