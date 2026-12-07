# Phase 03 — Persistence and migrations

**Parent:** BE-03 | **Dependencies:** 02 | **Status:** VERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** server/*store.ts, sqlite-store.ts and existing persistence boundary. Paths are candidates pending inspection.

## Child tasks

- [x] **BE-03.01 — Map logical entities to existing storage.** Acceptance: Reuse tables and abstractions where possible; document schema changes.
- [x] **BE-03.02 — Implement additive versioned migrations.** Acceptance: Test upgrade from existing database and backup/restore; no destructive changes without approval.
- [x] **BE-03.03 — Persist runs, attempts, context and artifact versions.** Acceptance: Atomic commits and authorised reads.
- [x] **BE-03.04 — Persist durable events, instructions and checkpoints.** Acceptance: Replay, deduplication and restart recovery tests.
- [x] **BE-03.05 — Implement usage reservations and retention primitives.** Acceptance: Concurrent budget accounting and scoped deletion tests.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Storage and verification

The [invocation store](../../../server/llm-sqlite-store.ts) adds a `llm_invocations` schema version to the existing SQLite database. It stores invocation tasks, context-reference snapshots, attempts, artifact pointers, ordered events and queued instructions. Existing Studio runs, document versions, approvals and checkpoints remain in `StageStore`. The project's runner keeps workflow artifact ownership. This migration does not modify those tables.

Task insertion and context attachment are atomic. A repeated key returns the original task for the same actor and inputs and rejects a conflicting request. The store binds all lookups to tenant and project scope. The owning service must authenticate and authorise that scope before using the store. Artifact pointers record the version committed by its owner and are idempotent. Orchestration will bind them to owner-side finalisation in BE-07.

Budget reservations run in an immediate SQLite transaction and enforce both a tenant-wide UTC daily limit and concurrent attempt limits. Reported usage settles to its actual amount. Expired attempts release concurrency but retain their reserved amount when usage is unknown. A usage receipt does not change the research workflow state. Durable event keys support replay after process restart, and provisional text receives a sequence without entering the replay log. Scoped retention clears resolved instruction bodies and preserves sequence and idempotency metadata.

Verification under Node 24.7: strict persistence TypeScript passed, six focused storage tests passed and the root suite passed 113 tests. The storage suite exercised upgrade and SQLite backup/restore, task replay, cross-project and tenant reads, separate workers competing for one budget, interrupted reservations, durable event gaps and scoped retention. BE-04 defines runtime configuration. No production database was migrated.
