# Backend v1.0 baseline (BE-H01)

Audited on 2026-12-07 on branch `feat/2.0-backend` at `4c0b091`. It covers the source in `plans/design-v2.0-update.md` §2 and the [extracted prompt](../PROMPT.md). Every claim cites the file that establishes it.

## Verified baseline

| Check | Observed result |
| --- | --- |
| `bun install --frozen-lockfile` (root, `api/`) | Passed. The worktree had no `node_modules`. Earlier runs resolved packages from the parent checkout. |
| `bun run test` on Node 24.7 | 113 passed. The default `node` on this machine is v23.4, which is outside `engines` and cannot strip types. Use Node 24 (`~/.nvm/versions/node/v24.7.0`). |
| `bun run typecheck` | Passed. |
| `api/` `bun run typecheck`, `bun test` | Passed, 86 tests. |

## What already exists

| Programme entity | v1.0 authority | Notes |
| --- | --- | --- |
| Project | `projectSchema` in `src/workflow/contracts.ts`, stored by `server/sqlite-store.ts` | Has an ID, a `fixture` or `research` mode, a monotonic revision and policy `workflow-3`. |
| Artifact | `artifactSchema`, 17 kinds in `src/workflow/artifacts.ts` | Project-scoped. Records author, digest, inputs and `createdAt`. |
| Artifact version | `revises`, `supersededBy`, `revisionReason` on `artifactSchema` | Content history is immutable and append-only. A `revise_artifact` command creates a new artifact ID. |
| Evidence | `registeredEvidence` in `src/workflow/evidence.ts`, readout artifacts | Synthetic `E<n>` items are scoped by project and phase. Readouts summarise them. |
| Relationship | `artifact.inputs`, `GET /artifacts/:id` lineage in `server/read-model.ts` | Untyped edges between artifacts in the same project. Kind-level dependencies are in `src/workflow/propagation.ts`. |
| Decision | `ux_report` artifact, `GET /findings` | A decision is approved only when it was reviewed at its current digest and its inputs are usable (`server/verify.ts` `usable`). |
| Execution run | `RunRecord` in `src/workflow/runs.ts`, `StageExecution` in `execution.ts` | Covers documentation runs only. Research commands are journalled as entries. |
| Blocker | Gate `HOLD`/`BLOCK` with `missing` in `server/gate.ts` | Produced per command. Nothing aggregates blockers per node. |
| Available action | `availableActions` and `inspectPhase` in `server/read-model.ts` | Per phase, with `allowedForRole`. Gives no reason when an action is unavailable. |
| Trace node | Browser only: `src/research/trace.ts` | Derived from browser drafts. Its evidence step is permanently `unsupported`. No backend contract exists. |

## State reconciliation (BE-H04)

The programme's six dimensions map onto existing values as follows. Each is derived from authoritative records. None is stored.

| Dimension | Programme values | Existing source | Decision |
| --- | --- | --- | --- |
| Execution | INACTIVE, ACTIVE, FINISHED, ERROR | `executionStates` (ADR 0003) | REUSE the enum. For research trace nodes, ERROR is never derived, because a gate denial is a hold, not an execution failure (ADR 0003 principle 4). |
| Readiness | READY, PENDING, BLOCKED | `PhaseStatus`, gate `needs`, `StageReadiness` | ADD. Derived from writer `needs` and review state. Each BLOCKED node lists its blockers. |
| Evidence support | SUPPORTED, PARTIAL, UNSUPPORTED, CONTRADICTORY, UNASSESSED | `StageReadiness.evidenceCompleteness`, `ux_report.evidenceRefs` | ADD. Phase 1 derives the evidence node only. Every other node stays UNASSESSED until Phase 5 (BE-M02). |
| Review | DRAFT, IN_REVIEW, APPROVED, REJECTED | `artifact.review`, reviewer transitions | ADD as a projection. REJECTED is reserved: `workflow-3` has no reject command, and reviewers reopen instead. It is never derived (DEFER). |
| Freshness | CURRENT, STALE, UNKNOWN | `phase.stale`, `supersededBy`, `usable()` | ADD as a projection. UNKNOWN means no artifact exists. |
| Integration | CONNECTED, DISCONNECTED, DEGRADED, NOT_REQUIRED | `project.mode`, STATE.md integration gaps | ADD. Measured outcomes are DISCONNECTED because no analytics are connected. Research-mode evidence is DISCONNECTED because the local registry is synthetic-only. |

The workflow research contract `workflow-3` is unchanged. The trace contract is versioned separately as `impact-1`, the same pattern as `documents-1` (ADR 0003 D-2).

## Classification of the backend programme

| ID | Task | Class | Rationale |
| --- | --- | --- | --- |
| BE-H01 | v1.0 baseline | — | This document. |
| BE-H02 | Data model reconciliation | REUSE + EXTEND | All ten entities exist (table above). Trace node, blocker and available action are added as derived read models, not tables. |
| BE-H03 | Canonical contracts | EXTEND | Add `impact-1` Zod schemas alongside `http-contracts.ts`, exported through `/contracts` and `bun run contracts`. |
| BE-H04 | State semantics | ADD (projection) | The six dimensions above, reconciled with ADR 0003. |
| BE-H05 | Local persistence | FIX + EXTEND | Workflow tables have no `schema_version` (GAPS H "Durable retries"). Adopt forward-only migrations as `stage-sqlite-store.ts` does. Additive only. |
| BE-H06 | Project isolation | REUSE + verify | `requireProjectScope` guards every read. Add explicit cross-project tests for the new routes. |
| BE-H07 | Trace service | ADD | Server read model over project, review and lineage state. Readiness depends on `needs`. |
| BE-H08 | Artifact integration | EXTEND | Nodes reference artifact IDs, revisions, digests and the `revises` chain. |
| BE-H09 | API compatibility | EXTEND | New `GET` routes only. Existing routes and response schemas are unchanged. |
| BE-H10 | Frontend handover | ADD | Deterministic scenario fixtures generated by running the real runner, plus a check that they don't drift. |
| BE-H11 | Regression testing | REUSE | Existing suites, plus new tests in every phase. |
| BE-M01 | Typed relationships | EXTEND | Type existing `inputs` edges from kind pairs. Traverse with cycle detection. |
| BE-M02 | Evidence assessment | ADD | Deterministic support rules over reviewed readouts and PMF thresholds. |
| BE-M03 | Context assembly | ADD | Bounded, project-scoped node context with no artifact payloads or participant data. |
| BE-M04 | LLM integration | EXTEND | Reuse `GenerationProvider` and `providerFromEnvironment`. No model SDK in the root (needs approval). Deterministic provider by default. |
| BE-M05 | Structured intelligence | ADD | Zod-validated, `untrusted: true` output in which every cited ID must resolve. |
| BE-M06 | Execution events | REUSE + EXTEND | Stage runs already provide cancellation, retry and recovery. Add a typed event view over runs and the journal. Push streaming is DEFER: clients poll today. |
| BE-M07 | Change detection | ADD | Field-level difference between an artifact and the revision it replaced. |
| BE-M08 | Change propagation | EXTEND | `propagation.ts` plans at kind level. Add instance-level affected artifacts with reasons. |
| BE-M09 | Human governance | REUSE | `revise_artifact`, `assess` dry-run and independent human review exist. Expose the preview through the impact view. |
| BE-M10 | Engineering delivery | REUSE + EXTEND | `development_handoff`, `build_receipt` and the deployment artifacts are manual delivery records with commit SHAs. Map them to the delivery node. |
| BE-M11 | Outcome foundation | ADD | Baselines and targets come from `pmf_experiment.measure` and `live_plan`. Measurements live in a new, additive table that carries attribution limitations. |
| BE-M12 | Intelligence evaluation | ADD | Eval catalog entries tied to executed tests: grounding, relevance, reliability, recovery. |
| BE-L01–L10 | Advanced capabilities | DEFER | Planned in [phase 7](phase-7-advanced.md). L04, L05 and L10 need external writes, credentials or cloud authorisation. |

## Constraints carried forward

- `api/` owns participants, consent decisions, evidence segments and synthesis drafts (ADR 0004). The trace reads the workflow server only.
- No model SDK is added to the root package without approval (`server/model-provider.ts`).
- Fixture writes are the only HTTP writes. Research-mode projects are read-only over HTTP.
- Persistence stays on local SQLite.
