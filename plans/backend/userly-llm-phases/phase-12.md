# Phase 12 — Backend release and handover

**Parent:** BE-12 | **Dependencies:** 11 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** Deployment, docs and contract artifacts. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-12.01 — Verify staging and production secret injection.** Acceptance: Readiness and authorised live smoke test.
- [ ] **BE-12.02 — Exercise rollback, feature disablement and in-flight recovery.** Acceptance: Committed artifacts preserved.
- [ ] **BE-12.03 — Publish integration pack.** Acceptance: OpenAPI, schemas, event examples, fixtures, auth/error/recovery semantics and compatibility notes.
- [ ] **BE-12.04 — Sign off backend P0 gates.** Acceptance: No critical security, data-loss or execution-integrity defects.
- [ ] **BE-12.05 — Promote through approved branch workflow.** Acceptance: No protected branch changes without approval; frontend remains untouched.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
