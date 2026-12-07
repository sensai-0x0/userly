# Phase 06 — Research intelligence

**Parent:** BE-06 | **Dependencies:** 05 | **Status:** UNVERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** packages/research-engine/, existing behaviour and instruction modules. Paths are candidates pending inspection.

## Child tasks

- [ ] **BE-06.01 — Define task registry and model profiles.** Acceptance: Task-driven selection, not hardcoded model names.
- [ ] **BE-06.02 — Assemble stage-aware context.** Acceptance: Authorised evidence, token budgeting and provenance.
- [ ] **BE-06.03 — Version prompts and output schemas.** Acceptance: Reproducible task inputs; untrusted content isolated from instructions.
- [ ] **BE-06.04 — Validate structured outputs and evidence references.** Acceptance: Invalid outputs never promoted; semantic grounding evaluated separately.
- [ ] **BE-06.05 — Implement question efficiency and artifact refinement service.** Acceptance: Use known context; versioned refinement preserves unrelated content.
- [ ] **BE-06.06 — Verify stage-specific tasks using mock fixtures.** Acceptance: Research methodology and gates preserved.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.
