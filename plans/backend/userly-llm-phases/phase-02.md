# Phase 02 — Contracts and schemas

**Parent:** BE-02 | **Dependencies:** 01 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** docs/CONTRACTS.md, existing OpenAPI, workflow contracts. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-02.01 — Define provider-neutral request/result and error schemas.** Acceptance: Runtime validation and version compatibility tests.
- [ ] **BE-02.02 — Define HTTP operations and typed event envelope.** Acceptance: Authenticated start/status/events/cancel/resume/instructions/capabilities/usage; reuse existing routes.
- [ ] **BE-02.03 — Define event ordering, replay and idempotency semantics.** Acceptance: Sequence, run ID, schema version, timestamp; provisional deltas distinguished from durable results.
- [ ] **BE-02.04 — Reconcile OpenAPI sources and export process.** Acceptance: One source of truth; contract checks pass.
- [ ] **BE-02.05 — Publish frontend-consumable types and deterministic fixtures.** Acceptance: Success, streaming, approval, cancellation, error and reconnect fixtures usable without live provider.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
