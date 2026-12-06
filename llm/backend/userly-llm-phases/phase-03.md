# Phase 03 — Persistence and migrations

**Parent:** BE-03 | **Dependencies:** 02 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** server/*store.ts, sqlite-store.ts and existing persistence boundary. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-03.01 — Map logical entities to existing storage.** Acceptance: Reuse tables and abstractions where possible; document schema changes.
- [ ] **BE-03.02 — Implement additive versioned migrations.** Acceptance: Test upgrade from existing database and backup/restore; no destructive changes without approval.
- [ ] **BE-03.03 — Persist runs, attempts, context and artifact versions.** Acceptance: Atomic commits and authorised reads.
- [ ] **BE-03.04 — Persist durable events, instructions and checkpoints.** Acceptance: Replay, deduplication and restart recovery tests.
- [ ] **BE-03.05 — Implement usage reservations and retention primitives.** Acceptance: Concurrent budget accounting and scoped deletion tests.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
