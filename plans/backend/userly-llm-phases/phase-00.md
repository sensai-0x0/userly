# Phase 00 — Architecture reconciliation

**Parent:** BE-00 | **Dependencies:** None | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** server/, api/, packages/research-engine/, ADRs. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-00.01 — Inventory active backend entry points and provider calls.** Acceptance: Document call graph and deployment ownership.
- [ ] **BE-00.02 — Read governance, ADRs and existing contracts.** Acceptance: Record constraints and canonical execution authority.
- [ ] **BE-00.03 — Baseline tests and existing capabilities.** Acceptance: Record existing failures and classify requirements.
- [ ] **BE-00.04 — Resolve shared package ownership and frontend freeze.** Acceptance: Approve boundary ADR; no duplicate provider or workflow authority.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
