# Phase 02 — Contracts and schemas

**Parent:** BE-02 | **Dependencies:** 01 | **Status:** VERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** docs/CONTRACTS.md, existing OpenAPI, workflow contracts. Paths are candidates pending inspection.

## Child tasks

- [x] **BE-02.01 — Define provider-neutral request/result and error schemas.** Acceptance: Runtime validation and version compatibility tests.
- [x] **BE-02.02 — Define HTTP operations and typed event envelope.** Acceptance: Authenticated start/status/events/cancel/resume/instructions/capabilities/usage; reuse existing routes.
- [x] **BE-02.03 — Define event ordering, replay and idempotency semantics.** Acceptance: Sequence, run ID, schema version, timestamp; provisional deltas distinguished from durable results.
- [x] **BE-02.04 — Reconcile OpenAPI sources and export process.** Acceptance: One source of truth; contract checks pass.
- [x] **BE-02.05 — Publish frontend-consumable types and deterministic fixtures.** Acceptance: Success, streaming, approval, cancellation, error and reconnect fixtures usable without live provider.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Contracts and compatibility

- [Provider contract](../../../server/llm-provider-contracts.ts) defines a versioned request and receipt, a provider-neutral failure code, provisional text callbacks and typed usage. The caller must validate output against the task schema before saving an artifact. Unsupported versions fail validation.
- [Workflow transport contract](../../../src/workflow/llm-http-contracts.ts) reuses stage start, status, cancel, retry, refinement and approval. It defines scoped bearer-authenticated event, instruction, capabilities and usage routes for implementation in BE-08. Start, cancel and retry retain the existing keyed, revision-checked stage command semantics. Queue requests accept a key and text. The service derives authority and ordering and binds replay to the same actor, run and request.
- `llm-event-1` sequences increase within a run. Only durable frames receive SSE IDs. Reconnect with `Last-Event-ID` to replay durable events after that sequence. Provisional deltas can leave gaps in the durable sequence. Clients recover the final result from the existing run status and document routes. An approval request never promotes an artifact.
- The API's canonical OpenAPI sits at [api/openapi/external_openapi.yaml](../../../api/openapi/external_openapi.yaml). Its root mirror is synchronized and checked by the existing verifier. The workflow and provider schema exports are generated from Zod using the existing root `contracts` script.
- [Synthetic event fixtures](fixtures/events-v1.json) cover success, text streaming, an approval request, cancellation, provider error and reconnect without credentials.

Verification: four focused contract cases, a strict TypeScript check, all 107 root tests, API typecheck and the 33-path OpenAPI check passed. The schema export parsed with `llm-event-1` and `llm-provider-1`. The legacy workflow runtime and routes are untouched by these additive contracts. BE-03 implements persistence and durability of the new records.
