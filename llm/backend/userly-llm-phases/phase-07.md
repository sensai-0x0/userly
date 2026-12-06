# Phase 07 — Execution orchestration

**Parent:** BE-07 | **Dependencies:** 06 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** server/stage-executor.ts, stage-service.ts, transitions and generation. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-07.01 — Integrate gateway into generation and assistance.** Acceptance: One authorised execution path.
- [ ] **BE-07.02 — Enforce four canonical states and separate approval.** Acceptance: Deterministic transitions; FINISHED does not mean approved.
- [ ] **BE-07.03 — Implement checkpoints, idempotency and atomic finalisation.** Acceptance: Duplicate/replayed requests cannot double-commit.
- [ ] **BE-07.04 — Implement cancellation, retry and resume.** Acceptance: Preserve committed work; classify recovery eligibility.
- [ ] **BE-07.05 — Implement queued instructions at safe boundaries.** Acceptance: Authorised ordering and durable status; no promise of mid-inference steering.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
