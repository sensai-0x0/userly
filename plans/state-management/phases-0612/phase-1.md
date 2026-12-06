---
id: SM-P1
title: Specification and contracts
stage: design
wave: A
source_sections: [§1, §2, §3, §4, §5, §6, §13, §21]
depends_on: [SM-P0]
status: complete
keywords: [contracts, zod, execution-state, status-reason, events, exceptions, behaviour-profile-schema, adr]
evals: [EV-SM-01, EV-SM-02, EV-SM-10]
---

# Phase 1: Specification and contracts

## Goal

Freeze the shared vocabulary so that phases 2, 3 and 7 can proceed in parallel without rework. This phase produces types, schemas, transition tables and ADRs, plus the contract tests that pin them. It adds no runtime behaviour.

## Entry criteria

- Phase 0 exit criteria are met.
- Decisions D-1…D-7 have been triaged.

## Tasks

### 1.1 Record architecture decisions

Write `docs/adr/0003-execution-state-dimension.md`, covering:

- the ten principles from §3
- the lifecycle stage, execution state and behaviour profile as three separate dimensions
- the resolution of each item D-1…D-7
- why there is no XState: a typed reducer is sufficient (§8)

### 1.2 Lifecycle contract (`src/workflow/lifecycle.ts`)

- Define `lifecycleStages = ['ideation','discovery','pmf','poc','usability','deployment']`.
- Map each stage to its phases and gate. For example: `ideation → [ideation]`, `discovery → [context, survey]`, `pmf → [pmf]`, `poc → [design, development]`, `usability → [usability, synthesis]` and `deployment → [deployment]`. Confirm this mapping against the phase-0 inventory.
- The stages are a grouping over the existing phases and do not replace them.

### 1.3 Execution state contract (`src/workflow/execution.ts`)

- Define `executionStates = ['INACTIVE','ACTIVE','FINISHED','ERROR']` and the `statusReasons` listed in §5.
- Define a legality table mapping each state to the reasons allowed with it. For example, `STALE` is legal only with `INACTIVE`, and `AWAITING_APPROVAL` only with `ACTIVE`.
- Define a discriminated union of `ExecutionEvent` covering all 15 events in §5. Each event carries a `runId`, `expectedRevision` and `issuedAt`.
- Define a transition table with the eight required rows. Any transition not in the table is illegal.

### 1.4 Completion metadata (§6)

Define a `StageReadiness` schema with independent fields: `execution`, `documentValidation`, `evidenceCompleteness`, `researchReadiness`, `humanApproval`, `evidenceValidity` and `publicationEligibility`. None of these fields is derived from the others.

### 1.5 Exception catalogue (`src/workflow/exceptions.ts`)

- List the 13 codes from §13. Give each a `kind` (one of `hold`, `cancel`, `transient`, `repairable` or `fatal`), `retryable`, `maxAttempts`, a `userMessage` and an `action`.
- `MISSING_CONTEXT` and `APPROVAL_REQUIRED` have kind `hold`, and `CANCELLED` has kind `cancel`. None of the three may map to `ERROR`.

### 1.6 Behaviour profile schema (`src/workflow/behaviour.ts`)

Write the Zod schema for the 17 fields in §7. This task covers the schema only. Phases 4 and 5 write the profile instances.

### 1.7 Artifact document schema

Extend `src/workflow/artifacts.ts` with the document envelope from §9:

- the envelope fields: metadata, sections, evidence references, assumptions, unknowns, validation findings, corrections and revision
- section-level `origin` (`template`, `model` or `user`) and `inputRevisions`

### 1.8 API contract (`src/workflow/http-contracts.ts`)

Add request and response schemas for each capability in §14:

- reuse the existing endpoints wherever they already cover a capability
- add `Idempotency-Key` and `expectedRevision` on every mutation
- describe the run-event stream format as a schema only

### 1.9 Contract export and documentation

- Bump `workflowVersion` to `workflow-4`.
- Extend `lifecycleContract()` and `apiContract()`, and make sure `bun run contracts` emits the new schemas.
- Update `docs/CONTRACTS.md`.
- Create `plans/AI-BEHAVIOUR.md`, `plans/DOCUMENT-LIFECYCLE.md` and `plans/ERROR-RECOVERY.md` as short documents that point to the contracts.

## Tests to write first

These are contract tests in `tests/contracts-execution.test.ts`:

- The transition table contains exactly the eight required rows (EV-SM-01).
- Every other combination of state and event is absent (EV-SM-02).
- The reason legality table has no orphan reasons.
- Every exception code has a policy, and holds never map to `ERROR`.
- A `StageReadiness` with `documentValidation: passed` and `researchReadiness: not_started` parses (EV-SM-10).
- `workflowProblems()` still returns `[]`.

## Deliverables

ADR 0003, five new or extended `src/workflow/*` contract modules, updated `CONTRACTS.md`, the three `plans/*.md` pointer documents and the contract tests.

## Exit criteria

- The contract tests pass.
- `bun run typecheck` and `bun run contracts` pass.
- No runtime module imports the new contracts yet, apart from the export script.
- An independent review of the contracts has been recorded.

## Risks

- **Over-specifying.** Keep the status reasons to the list in §5 and add new ones only when a test requires them.
- **Breaking persisted projects.** The `workflow-4` bump needs the migration added in phase 3. Until then, older stored data must still load through `storedProjectSchema`.
