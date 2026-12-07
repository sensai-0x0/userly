---
id: "EV-SM-25"
title: "Concurrent stage command replay"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
depends_on: ["ADR-0003", "BE-08"]
tests: ["tests/llm-http.test.ts::EV-SM-25"]
---

# Concurrent stage command replay

A burst of identical starts and cancellations commits one run and one cancellation without creating a document.
