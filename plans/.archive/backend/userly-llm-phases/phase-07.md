# Phase 07 — Execution orchestration

**Parent:** BE-07 | **Dependencies:** 06 | **Status:** VERIFIED ON SYNTHETIC FIXTURES | **Priority:** P0 unless explicitly optional

**Ownership / locations:** `server/stage-model.ts`, `server/stage-executor.ts`, `server/stage-service.ts` and the documentation and invocation stores.

## Child tasks

- [x] **BE-07.01 — Integrate gateway into generation and assistance.** Acceptance: One authorised execution path.
- [x] **BE-07.02 — Enforce four canonical states and separate approval.** Acceptance: Deterministic transitions; FINISHED does not mean approved.
- [x] **BE-07.03 — Implement checkpoints, idempotency and atomic finalisation.** Acceptance: Duplicate/replayed requests cannot double-commit.
- [x] **BE-07.04 — Implement cancellation, retry and resume.** Acceptance: Preserve committed work; classify recovery eligibility.
- [x] **BE-07.05 — Implement queued instructions at safe boundaries.** Acceptance: Authorised ordering and durable status; no promise of mid-inference steering.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Verified behavior and handover

- FR-02, FR-03, FR-04 and FR-05 use the existing gateway and task registry for fixture Studio generation, section repair, and optional assistance. Reads trigger no model work. Disabled mode uses deterministic templates. Live Studio remains unavailable until the workflow can verify transfer approval for the actual prompt contents.
- FR-06 and FR-08 keep execution in the four-state reducer. The proposed document passes deterministic validation before SQLite commits the revision, run outcome, execution transition and successful task link together. Input changes can reject late output. Concurrent identical commands replay their committed response. An independent human reviewer can approve the finished revision.
- FR-07, FR-08 and FR-12 preserve committed work on cancellation or restart. A targeted retry retains the original section and canonical checkpoint, and the gateway owns upstream retries. Scoped authors queue ordered instructions on open runs. The next eligible task includes only corrections that fit its prompt. Reservation records their assignment atomically, and terminal runs discard unused instructions. Startup also reconciles them when the model is disabled.
- Phase 08 owns HTTP instruction transport, scoped event replay and usage. The external research API still needs trusted originating-job authorisation before using the model gateway.

## Verification

The Node 24.7 root suite passed 150 tests, including six new SQLite orchestration regressions. Strict backend TypeScript, production build, JSON schema export and archived plan validators passed. The research API passed 87 tests and matched 33 OpenAPI paths. Chrome passed 29 tests, including all ten WORKSPACE cases. The opt-in audit capture was skipped. No external provider call was made during this phase.
