# Phase 09 — Security and governance

**Parent:** BE-09 | **Dependencies:** 08; controls begin 00 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** All backend boundaries. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-09.01 — Review threat model and tool permissions.** Acceptance: No model-driven permission escalation or approval bypass.
- [ ] **BE-09.02 — Verify tenant and project isolation.** Acceptance: Negative tests across runs, artifacts, streams and context.
- [ ] **BE-09.03 — Verify consent, minimisation and provider policies.** Acceptance: Prohibited data cannot reach disallowed providers.
- [ ] **BE-09.04 — Verify redaction, rotation and retention/deletion.** Acceptance: Seeded sensitive values absent from unauthorised logs and traces.
- [ ] **BE-09.05 — Run adversarial and concurrency security tests.** Acceptance: Zero unresolved critical security failures.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
