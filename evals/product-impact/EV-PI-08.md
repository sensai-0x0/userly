---
id: "EV-PI-08"
title: "Product Impact reads are scoped and never write"
status: "implemented"
grader: "node-test"
fixture_class: "synthetic_only"
dimension: "isolation"
tests: ["tests/impact-http.test.ts::the impact routes serve the derived trace read-only, scoped and uncached", "tests/workflow-store-migrations.test.ts::a principal scoped to one project cannot read another project or its trace inputs"]
expected: "Trace reads need a scoped credential, deny other projects and leave the project revision unchanged."
---

# EV-PI-08 | Product Impact reads are scoped and never write

**Pass criterion.** Trace reads need a scoped credential, deny other projects and leave the project revision unchanged.

**Evidence.** The automated tests listed in `tests` run against synthetic fixtures produced through the real gate, using deterministic composition or fake providers. No participant data is involved. This contract does not cover live-model behaviour.
