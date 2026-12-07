# Phase 08 — API and event streaming

**Parent:** BE-08 | **Dependencies:** 07 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** Existing server HTTP and api routes; no React changes. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-08.01 — Implement or reconcile authenticated run endpoints.** Acceptance: Contract and permission tests pass.
- [ ] **BE-08.02 — Implement SSE or existing equivalent.** Acceptance: Ordered events, reconnect and final status recovery.
- [ ] **BE-08.03 — Expose cancellation, recovery, instructions and refinement.** Acceptance: Idempotent operations and typed errors.
- [ ] **BE-08.04 — Expose capabilities, usage and restricted diagnostics.** Acceptance: No secret disclosure or unauthorised configuration changes.
- [ ] **BE-08.05 — Publish executable API examples and fixtures.** Acceptance: Independent client can complete full research journey.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
