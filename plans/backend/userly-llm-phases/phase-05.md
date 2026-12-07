# Phase 05 — Model gateway

**Parent:** BE-05 | **Dependencies:** 03, 04 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** server/model-provider.ts; shared gateway only if justified. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-05.01 — Extend authoritative provider interface.** Acceptance: No parallel invocation pathways.
- [ ] **BE-05.02 — Implement deterministic mock adapter.** Acceptance: Scripted streaming, failures and usage fixtures.
- [ ] **BE-05.03 — Integrate Anthropic adapter.** Acceptance: Approved live smoke test and capability checks.
- [ ] **BE-05.04 — Normalise streaming, errors and usage.** Acceptance: Provider-neutral contract parity.
- [ ] **BE-05.05 — Implement bounded timeouts, retry and cancellation.** Acceptance: Abort propagation and no unsafe retry of side effects.
- [ ] **BE-05.06 — Enforce routing and budget hooks.** Acceptance: Reject unsupported capabilities or unapproved provider transfers.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
