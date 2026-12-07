# Phase 06 — Research intelligence

**Parent:** BE-06 | **Dependencies:** 05 | **Status:** VERIFIED ON SYNTHETIC FIXTURES | **Priority:** P0 unless explicitly optional

**Ownership / locations:** `src/workflow/instructions.ts`, `src/workflow/questions.ts`, `server/stage-sections.ts`, and `server/llm-task-registry.ts`. The research engine keeps ownership of methodology, sampling, and evidence formats.

## Child tasks

- [x] **BE-06.01 — Define task registry and model profiles.** Acceptance: Task-driven selection, not hardcoded model names.
- [x] **BE-06.02 — Assemble stage-aware context.** Acceptance: Authorised evidence, token budgeting and provenance.
- [x] **BE-06.03 — Version prompts and output schemas.** Acceptance: Reproducible task inputs; untrusted content isolated from instructions.
- [x] **BE-06.04 — Validate structured outputs and evidence references.** Acceptance: Invalid outputs never promoted; semantic grounding evaluated separately.
- [x] **BE-06.05 — Implement question efficiency and artifact refinement service.** Acceptance: Use known context; versioned refinement preserves unrelated content.
- [x] **BE-06.06 — Verify stage-specific tasks using mock fixtures.** Acceptance: Research methodology and gates preserved.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Verified behavior and handover

- The existing [gateway](../../../server/model-provider.ts) selects profiles from the [task registry](../../../server/llm-task-registry.ts). Each Studio generation, refinement and repair names its operation, prompt revision, structured output revision, and included input versions. The existing contract exporter publishes `document_sections` revision 1 from the validator.
- The [prompt composer](../../../src/workflow/instructions.ts) fits complete fenced values within the profile's UTF-8 byte budget, starting with corrections and relevant facts. It records only included context and upstream versions, checks project and stage scope, and excludes observed evidence and evidence-bearing documents while the consent-aware resolver is pending.
- The [section service](../../../server/stage-sections.ts) rejects duplicate, missing, unexpected and unfinished sections. It preserves sections outside the selected target, along with the existing assumptions and unknowns during refinement. Only validated facts or deterministic derivations satisfy decision-critical questions.
- The gateway checks returned evidence references against the stored input snapshot by kind, ID and digest. A conflicting or repeated reference rejects the result and keeps known usage. The research gate still owns evidence eligibility, consent and approval. Semantic grounding requires separate evaluation in BE-11.
- Verification used synthetic fixtures across all six documentation stages, including scope and budget failures, targeted repair, unresolved evidence and competing citations. BE-07 can now connect the task preparation to persisted, authorised execution. No production research routes or evidence promotion were enabled.

The root suite passed 129 tests on Node 24.7. Strict backend TypeScript, the production build, the versioned schema export and archive checks passed. The research API passed 86 tests and matched 33 OpenAPI paths. Chrome passed 22 Playwright cases including all 10 WORKSPACE journeys, with the opt-in capture skipped.
