# Phase 01 — Domain data model

**Parent:** BE-01 | **Dependencies:** 00 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** Existing workflow contracts, research-engine and server domain modules. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-01.01 — Define run, task, attempt and instruction identities.** Acceptance: Stable IDs, tenant/project scope, relationships and lifecycle invariants.
- [ ] **BE-01.02 — Define context snapshot, prompt version and model profile.** Acceptance: Reproducible context references and versioned configuration.
- [ ] **BE-01.03 — Define artifact versions, evidence references and approval records.** Acceptance: Separate generated, validated and approved content.
- [ ] **BE-01.04 — Define usage, budget reservations and failure records.** Acceptance: Account for unknown usage and concurrent requests.
- [ ] **BE-01.05 — Map existing entities and four execution states.** Acceptance: Preserve existing semantics; cancellation and approval are separate dimensions.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
