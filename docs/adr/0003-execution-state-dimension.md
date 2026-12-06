# ADR 0003: Execution state as a separate dimension

Adopted on 2026-12-06 for the state-aware research workspace ([base.md](../../plans/state-management/base.md), [phases](../../plans/state-management/phases-0612/README.md)).

## Context

Userly already models research progress as ten phase state machines across gates G01–G05, with gate evaluation, compare-and-swap revisions and an append-only journal. The state-aware workspace adds an AI collaborator that drafts research *documentation* stage by stage. That documentation needs its own lifecycle: start, generate, validate, fail, cancel, reopen and go stale. That lifecycle must not leak into research promotion, which requires evidence and independent review.

## Decision

The workspace keeps three dimensions separate:

1. **Lifecycle stage** (`src/workflow/lifecycle.ts`) is one of six user-facing stages, and each stage groups existing research phases:

   | Stage | Phases |
   | --- | --- |
   | Ideation | `ideation` |
   | Discovery | `context`, `survey` |
   | PMF | `pmf` |
   | POC | `design`, `development` |
   | Usability | `usability`, `synthesis` |
   | Deployment | `deployment`, `live` |

2. **Execution state** (`src/workflow/execution.ts`) has four primary states: `INACTIVE`, `ACTIVE`, `FINISHED` and `ERROR`. A typed `reason` refines each state, and a legality table restricts which reasons each state allows. Eight primary transitions are permitted, and secondary events refine the `ACTIVE` reason. Every other pair of state and event is rejected.

3. **Behaviour profile** (`src/workflow/behaviour.ts`) configures, for each stage, the role, objective, context, tools, prohibitions, output schema, completion criteria and budgets. Profiles configure one model interface and never authorise actions.

## Principles

- The application owns state and policy. The LLM proposes content only.
- The application never moves a stage to `FINISHED` because a model says it has finished. Completion requires deterministic validation of the document.
- Documentation completion, evidence, research readiness, approval and publication are separate fields in `StageReadiness`.
- Holds (`MISSING_CONTEXT`, `APPROVAL_REQUIRED`) and cancellation never enter `ERROR`.

## Resolutions of D-1…D-7

| # | Resolution |
| --- | --- |
| D-1 | Stages group phases, using the table above. The `deployment` phase records software deployment plans and receipts, and `live` holds the live research plan, so both belong to the documentation-only Deployment stage. `start_live_capture` stays external and BLOCKed. |
| D-2 | Execution state, runs, document revisions and context are stored **outside** the project body, in their own append-only tables. The research contract `workflow-3` is unchanged and is not bumped. The new storage is versioned by `documentContractVersion` (`documents-1`) and a SQLite `schema_version` table. |
| D-3 | `src/workflow/exceptions.ts` catalogues 13 codes by kind (`hold`, `cancel`, `transient`, `repairable` or `fatal`), with bounded retry policies. `WorkflowError` remains the HTTP error envelope. |
| D-4 | `plans/STATE.md` stays authoritative. `plans/INTEGRATION-STATE.md` is not created. |
| D-5 | Testing uses Zod 4, `node --test` and Playwright. Python tooling is not used. |
| D-6 | The work adds a `GenerationProvider` next to the existing `AssistanceProvider` in the same module. The deterministic provider is the default, and a model provider is used only when configured on the server. |
| D-7 | The Deployment stage produces planning documents only. |

## Not adopted

- **XState.** The four-state machine is a pure reducer over a transition table (`src/workflow/execution-reducer.ts`), and nothing requires parallel regions or nested states.
- **Multiple runtime agents.** The work uses one provider interface with deterministic routing by profile.
- **Automatic regeneration on invalidation.** Affected stages are marked `STALE` and offered targeted updates instead.

## Consequences

- The research gate and the documentation runner share project scope, authentication and the HTTP envelope, but each has its own policy path.
- A `FINISHED` documentation stage tells you nothing about whether the research gates have passed. The UI always shows both.
