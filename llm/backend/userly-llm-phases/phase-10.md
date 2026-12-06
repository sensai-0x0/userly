# Phase 10 — Observability and operations

**Parent:** BE-10 | **Dependencies:** 08; instrumentation begins 02 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** Gateway, execution services, platform configuration. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-10.01 — Correlate run, task, attempt and trace IDs.** Acceptance: End-to-end diagnosis without raw sensitive payloads.
- [ ] **BE-10.02 — Integrate privacy-filtered LangSmith and OpenTelemetry or existing equivalents.** Acceptance: Trace smoke test; telemetry failure does not corrupt execution.
- [ ] **BE-10.03 — Verify atomic budget and concurrency enforcement.** Acceptance: No unapproved invocation beyond reserved limit.
- [ ] **BE-10.04 — Expose health, latency, usage and failure metrics.** Acceptance: Operational alerts and readiness checks.
- [ ] **BE-10.05 — Document recovery and provider outage procedures.** Acceptance: Operator can diagnose and recover using documented steps.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
