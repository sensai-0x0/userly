# Phase 04 — Configuration and secrets

**Parent:** BE-04 | **Dependencies:** 02 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** Existing authoritative config directory and dependency container. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-04.01 — Validate environment-specific configuration and precedence.** Acceptance: Redacted startup errors; deterministic resolution.
- [ ] **BE-04.02 — Define model profiles, capabilities and limits.** Acceptance: Explicit model IDs, timeouts, retries and data policy.
- [ ] **BE-04.03 — Configure server-only secrets and deployment injection.** Acceptance: No credentials in VITE variables, bundles or logs.
- [ ] **BE-04.04 — Configure mock and live modes.** Acceptance: CI needs no credentials; production never silently uses mock.
- [ ] **BE-04.05 — Expose readiness and safe configuration diagnostics.** Acceptance: Disabled providers do not require credentials; enabled invalid providers fail readiness.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
