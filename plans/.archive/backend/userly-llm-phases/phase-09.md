# Phase 09 — Security and governance

**Parent:** BE-09 | **Dependencies:** 08; controls begin 00 | **Status:** VERIFIED ON THE LOCAL FIXTURE BOUNDARY | **Priority:** P0 unless explicitly optional

**Ownership / locations:** Workflow HTTP and SQLite, model admission, API consent and credential boundaries.

## Child tasks

- [x] **BE-09.01 — Review threat model and tool permissions.** Acceptance: No model-driven permission escalation or approval bypass.
- [x] **BE-09.02 — Verify tenant and project isolation.** Acceptance: Negative tests across runs, artifacts, streams and context.
- [x] **BE-09.03 — Verify consent, minimisation and provider policies.** Acceptance: Prohibited data cannot reach disallowed providers.
- [x] **BE-09.04 — Verify redaction, rotation and retention/deletion.** Acceptance: Seeded sensitive values absent from unauthorised logs and traces.
- [x] **BE-09.05 — Run adversarial and concurrency security tests.** Acceptance: Zero unresolved critical security failures.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Verification and release boundary

- FR-05, FR-06 and FR-09 are covered in the [threat model](../../../docs/security/userly-threat-model.md). The model has no tool permission, and a reviewer approves only the current finished execution and exact document revision. Concurrent reopening invalidates an in-flight approval.
- Scoped run, stream, artifact and context reads passed negative controls. A rotated bearer replaced the old credential on restart. The gateway refuses mismatched tenant and data policies before dispatch. Studio accepts only the local mock, and the research API rechecks consent before evidence access.
- Terminal runs erase instruction bodies and retain their idempotent receipt and applied task ID. Idle instructions expire after 24 hours and are checked at startup, on use and hourly. Durable event and error payloads contain allowlisted metadata. Storage backup and WAL retention remain deployment controls.
- Node 24.7 passed 156 root tests, including the added fixture canary, approval race and expiration checks. The research API passed 87 tests and matched 33 OpenAPI paths. Strict backend TypeScript, the production build, schema export and archive validators passed. No critical issue remains open on the verified local fixture path.
- Production exposure, scoped research-job grants, real evidence transfer policy and infrastructure retention remain release prerequisites. The engineering verification used synthetic fixtures and did not activate any external model path.
