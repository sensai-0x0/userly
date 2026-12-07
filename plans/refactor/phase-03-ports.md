# RF-03 — Backend ownership and ports

| Field | Value |
| --- | --- |
| State | **ACCEPTED** on evidence (coordinator, under RD-09) |
| Branch | `refactor/backend-boundaries` from `develop` `5b5c459` (includes the parallel `metacognitive-memory` phases 1–5, verified 8/8) |
| Depends on | RF-02 |
| Persistence change | Additive only: a `domain_outbox` table, versioned as the `domain_outbox` component, in the existing workflow SQLite file. No existing table changed. Rollback is to stop using the adapter; the table can stay. A database written by a newer version is refused. |

## Delivered (tests written first)

| Deliverable | Where | Evidence |
| --- | --- | --- |
| Shared deterministic processing capability. Steps: scope before acquisition, prohibited-field exclusion (nothing retained), deterministic normalisation (trim, enum, ISO date, lists, integers, null as unknown), conflict preservation, quarantine of unmapped and invalid values with the original content, required-field validation, field-level reconciliation and a typed change set. | `server/processing/{pipeline,transforms}.ts` | `tests/processing.test.ts` (7): repeatable, no mutation, no silent coercion, explicit partial or rejected outcomes |
| Committed-event outbox port: deduplicated, at-least-once delivery, tenant-scoped acknowledgement, durable across restart, versioned schema | `server/ports/event-outbox.ts` (memory and SQLite) | `tests/event-outbox.test.ts` (8), a shared conformance suite for both adapters |
| Application intelligence port: vendor- and graph-independent, with request validation, a deadline that aborts the backend, output-schema validation, `unavailable` when no backend is configured, and no leaking of upstream error text | `server/ports/intelligence.ts` | `tests/intelligence-port.test.ts` (6) |
| Orchestration port with the legacy stage executor behind it (activation ID used as the idempotency key; status mapped to the `executionState` contract) | `server/ports/orchestration.ts` | `tests/orchestration-port.test.ts` (3): valid state, replay starts no second run, unknown capability or input refused without side effects |
| Dependency and import boundaries (ADRs 0001, 0004, 0005, 0006): `src/` never imports `server/`; the engine and memory packages stay host-agnostic; vendor SDKs only in the registered adapter (the `api/` gap is pinned so it cannot spread); raw vendor hosts only in adapters; processing and ports never depend on providers, the gateway or the graph | `tests/boundaries.test.ts` (6) | A mutation check planted a forbidden import and both guards failed as expected |

## Results

`bun run typecheck` and `bun run build` pass. Root unit tests: 234/234. `api/`: 92/92. Chrome: see the build log entry.

## Gate assessment

| Gate | Status |
| --- | --- |
| Existing API and research journeys still work | Met: `api/` 92, root 234 and browser regression (build log) |
| Dependency and import boundaries tested | Met |
| Shared deterministic processing passes fixtures and field-level reconciliation | Met |
| Parity, tenant isolation, migration rollback and storage reconciliation | Met for this scope: outbox tenant isolation, additive versioned migration with downgrade refusal, and legacy parity through the orchestration adapter (the existing runtime runs unchanged) |

## Notes and follow-ups

- The duplicated model-configuration stacks (D-2), the second Anthropic path (D-3) and the provider-interface duplication (D-4) belong to RF-04, where the intelligence port gets its gateway backend.
- The research API's direct Anthropic adapter remains a recorded ADR 0006 gap. The boundary test stops it from spreading.
