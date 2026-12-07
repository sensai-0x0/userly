# RF-08 — Knowledge propagation and contextual intelligence

| Field | Value |
| --- | --- |
| State | Part 1 (propagation): **ACCEPTED** on evidence. Part 2 (contextual intelligence): see its section. |
| Branches | `feat/product-intelligence-propagation` (part 1) and `feat/contextual-intelligence` (part 2), both from `develop` |
| Depends on | RF-07 and the verified shared processing |

## Part 1 — knowledge propagation (tests written first)

The knowledge dependency graph (`server/knowledge/`) is **separate from the execution graph**. It reuses the artifact model in `src/workflow/propagation.ts` (`upstreamOf`) as its causality authority.

| Property | How | Evidence |
| --- | --- | --- |
| Committed changes mark downstream knowledge stale, with the causal path | Breadth-first over explicit `dependsOn` edges | `tests/knowledge-propagation.test.ts` |
| Downstream evidence backfills upstream documents without erasing old versions | Upstream records declare `unknowns`; a change that states one produces a versioned **proposal** (field, value, evidence reference, reason, uncertainty), and applying it creates a new version, keeping the history | Same file |
| No unsupported causality | An edge between artifact kinds is refused (`UNSUPPORTED_CAUSALITY`) unless the artifact model declares it; backfills come only from explicitly stated facts, never inference | Same file |
| Concurrency and version checks | Proposals carry `baseVersion`; a moved target is refused (`VERSION_CONFLICT`) and the human edit is kept | Same file |
| No cycles or cross-tenant leaks | Visited set, depth bound (truncation reported), every lookup scoped by tenant and project | Same file |
| Event-driven, delivery reconciled | An outbox consumer propagates each committed event once, acknowledges only after success, skips redeliveries, leaves failures pending for retry, and drains one tenant at a time | `tests/knowledge-consumer.test.ts` |
| Deterministic | No model, provider, intelligence or graph-SDK imports | `tests/boundaries.test.ts` |

Root unit 287/287, typecheck and build pass; `api/` 92/92. No UI changed (Chrome results are in the build log).

## Part 2 — contextual intelligence

Recorded in the same file when part 2 lands.
