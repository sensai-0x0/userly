# Phase 11 — Testing and intelligence evaluations

**Parent:** BE-11 | **Dependencies:** 09, 10; tests begin 00 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** tests/, evals/, research-engine/evals/. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-11.01 — Run deterministic unit, contract and integration suites.** Acceptance: All required tests pass without live keys.
- [ ] **BE-11.02 — Extend EV-SM and intelligence evaluation catalogs.** Acceptance: Versioned fixtures and rubrics for grounding, context, schema and stage awareness.
- [ ] **BE-11.03 — Run restart, replay, cancellation and concurrency scenarios.** Acceptance: No data loss or duplicate commits.
- [ ] **BE-11.04 — Run controlled live Anthropic evaluations.** Acceptance: Approved budget, model/prompt versions and measured scores.
- [ ] **BE-11.05 — Run API load and security regression tests.** Acceptance: Calibrated latency targets and zero critical bypasses.
- [ ] **BE-11.06 — Record release evidence and remaining P1/P2 gaps.** Acceptance: Supervisor approves thresholds and evidence.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
