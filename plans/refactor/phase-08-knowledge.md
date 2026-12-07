# RF-08 — Knowledge propagation and contextual intelligence

| Field | Value |
| --- | --- |
| State | **ACCEPTED** on evidence. Part 1 (propagation) is live; part 2 (contextual intelligence) ships **disabled by default** and needs a privacy review before any live collection. |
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

## Part 2 — optional contextual intelligence (tests written first)

`server/context-intel/` is **off by default** and is never a prerequisite for research or release. It implements the master prompt's optional subgraph for the P0/P1 sources only: declared preferences plus a user-supplied public website.

| Acceptance item | How | Evidence |
| --- | --- | --- |
| The consent-off path works with no outbound call | Disabled or without consent, only declared preferences are returned and nothing is fetched | `tests/contextual-intelligence.test.ts` |
| Declared preferences outrank inferred ones; inferred ones stay tentative until reviewed | Declared first and unchanged; inferred preferences are `origin: inferred`, `reviewState: tentative`, with an evidence reference, a consent reference and a 30-day expiry | Same |
| No sensitive inference | Only the allow-listed dimensions `technical_depth` and `terminology` exist, so traits such as health, politics or religion cannot be produced | Same (hostile-content test) |
| Embedded instructions are data | Inference is deterministic term counting, so page text cannot trigger a call or change policy | Same |
| SSRF protections, safe redirects, size and time limits | https on the default port only; no credentials; no IP literals or local names; hostname allowlist; `redirect: 'error'`; content-type and size limits; 5 s timeout | Same (11 refused URLs) |
| Missing or failed sources give partial outcomes, never fabricated attributes | Failures are listed with codes; no preference is invented | Same |
| Revocation | Removes inferred profiles and keeps declared ones; without fresh consent nothing is collected | Same |
| No model, provider or ambient network client | Outbound only through the injected `fetch` | `tests/boundaries.test.ts` |

**Not enabled, by design.** The GitHub adapter, the P2 sources and live collection need separate approval and a privacy review (OAIC APP guidance as reference). Hostname allowlisting is the primary SSRF control. Before any live use, deployments must also pin resolved addresses at the HTTP agent to defeat DNS rebinding; this is a recorded follow-up.
