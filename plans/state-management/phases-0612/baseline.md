---
id: SM-P0-BASELINE
title: Phase 0 baseline — observed state before the state-aware workspace
phase: SM-P0
recorded: 2026-12-06
branch: feat/state-aware-workspace (from 9ef1947)
status: complete
---

# Phase 0 baseline

## Observed checks

These checks were run on 2026-12-06 on branch `feat/state-aware-workspace`.

| Check | Result |
| --- | --- |
| System `node` (v23.4.0) `bun run test` | **Fail.** Node 23.4 cannot load `.ts` test files (`ERR_UNKNOWN_FILE_EXTENSION`) and is outside `engines` (`^22.18 \|\| ^24 \|\| >=26`). Use Node 24, as in `.nvmrc`. |
| Node 24.7 `bun run typecheck` | Pass |
| Node 24.7 `bun run test` | 19 passed, 0 failed |
| Node 24.7 `bun run build` | Pass. The largest chunk is `DependencyGraph` at 445 kB. |
| `bun run test:browser` | 13 passed, Chrome |
| Strict `tsc` over `server/*.ts src/workflow/*.ts` | Pass, no output |
| `packages/research-engine` `bun run verify` | **Fail.** `TS2688: Cannot find type definition file for 'bun-types'` because the engine's dev dependencies are not installed in this worktree. This failure was already present and is recorded rather than fixed here. |

**Running the checks.** Prefix commands with `PATH=$HOME/.nvm/versions/node/v24.7.0/bin:$PATH`, or use `nvm use`.

## State ownership inventory

| Kind | Location | Notes |
| --- | --- | --- |
| Authoritative research state | `server/runner.ts`, `server/gate.ts`, `server/verify.ts`, `src/workflow/machine.ts`, `src/workflow/contracts.ts` | There are ten phase finite-state machines across G01–G05. The project body is a single JSON document guarded by compare-and-swap on `revision`, with an append-only journal and a redacted audit trail. |
| Persistence | `server/store.ts` (`MemoryStore`), `server/sqlite-store.ts` | Tables are `projects`, `journal` and `audit`. **There is no explicit schema version table.** |
| HTTP | `server/http.ts`, `src/workflow/http-contracts.ts` | Loopback `/api/v1` with scoped bearer authentication. Commands, assessment and assistance are limited to fixture projects. |
| Derived views | `server/read-model.ts`, `src/workflow/presentation.ts`, `src/workflow/propagation.ts` | `PhaseStatus` is derived. Propagation only plans changes and is never persisted. |
| Browser drafts | `src/research/workspace.ts`, `src/research/drafts.ts`, `src/planning.ts` | These are kept in `localStorage` and separate from the runner, as AGENTS.md requires. |
| API workspace UI | `src/components/RuntimeWorkspace.tsx`, `src/research/runtime-client.ts` | Uses a token session and `queryApi` with a schema-validated response. |

## AI surface

- `server/assistance.ts` has an `AssistanceProvider` with `source: 'deterministic' | 'model'`. The only implementation is `localProvider`, which echoes the phase's `assistance` string and its next actions.
- `/assistance` returns *suggestions*, not documents. There is no generation, no structured documents, no streaming and no cancellation endpoint. The provider has an 8-second timeout through `AbortSignal.timeout`.
- Assistance is disabled unless `USERLY_ASSISTANCE=local`.

## Errors in use

`WorkflowError(status, code, message, missing)` maps status 409 and 404 to HOLD and every other status to BLOCK. The codes in use are:

- **HOLD:** `REVISION_CONFLICT`, `IDEMPOTENCY_CONFLICT`, `PROJECT_EXISTS`, `ASSISTANCE_DISABLED`, `PROJECT_NOT_FOUND`, `ARTIFACT_NOT_FOUND`, `ROUTE_NOT_FOUND`, plus gate holds for missing inputs
- **BLOCK:** `ROLE_DENIED`, `SCOPE_DENIED`, `RESEARCH_WRITE_UNAVAILABLE`, `REVISION_TARGET_UNAVAILABLE`, `RESEARCH_ASSISTANCE_UNAVAILABLE`
- **Other:** 400 `INVALID_CONTRACT` and `INVALID_JSON`; 401 `AUTH_REQUIRED`; 413 `BODY_TOO_LARGE`; 415 `JSON_REQUIRED`; 500 `INTERNAL_ERROR`

## Requirement classification (base.md §4–§17)

| § | Requirement | Class | Evidence |
| --- | --- | --- | --- |
| 4 | Six user-facing lifecycle stages | partial | Ten phases exist, but no stage grouping (`machine.ts`) |
| 4 | Concurrent independent activities | exists | Each phase has its own state, with dependencies through `needs` |
| 5 | Four execution states and reasons | missing | Only research states and the derived `PhaseStatus` exist |
| 5 | Validated events and deterministic rejection | partial | The gate rejects deterministically for research actions, but there are no execution events |
| 5 | Duplicate or stale event protection | exists (research) | Compare-and-swap revisions and idempotency keys in the runner |
| 6 | Separate readiness dimensions | partial | Review is separate from authoring, but there is no `StageReadiness` |
| 7 | Behaviour profile registry | missing | There is one `assistance` string per phase |
| 7 | Instruction composition and data fencing | missing | — |
| 8 | Authoritative context with provenance | partial | Artifacts carry `inputs`, `digest` and `revision`, but there are no context items or classification |
| 8 | Question policy | missing | — |
| 9 | Typed document schemas and section regeneration | missing | Artifact payload contracts exist, but there are no documents, sections or origins |
| 10 | Dependency invalidation | partial | `gate.ts` `invalidate()` supersedes research artifacts. `propagation.ts` only plans. |
| 11–12 | Workspace areas and state-specific views | partial | `RuntimeWorkspace` has phases, artifacts, history and commands, but no per-state views and no collaborator panel |
| 13 | Typed exception catalogue | partial | `WorkflowError` with HOLD/BLOCK, but no recoverability policy |
| 14 | Run, cancel, retry, input and section endpoints | missing | Project, phase, artifact, journal, audit, assess, commands and assistance endpoints exist |
| 14 | Idempotency bound to the caller | exists | `#replay` checks the actor, role and payload digest. GAPS.md is out of date on this point. |
| 15 | No model call for deterministic operations | exists | No model is used anywhere |
| 16 | Accessibility basics | partial | A skip link, polite and assertive live regions, and focus management exist in `App.tsx` |
| 17 | Checkpoints, interrupted-run recovery, versioned schema | missing | — |
| 17 | Project isolation | exists | `requireProjectScope` and project-keyed tables |

## Mocked, duplicated or disconnected code

- `propagation.ts` plans revisions and `gate.ts` `invalidate()` executes supersession. They are two separate models of downstream impact. The phase 6 plan reuses the graph rather than adding a third model.
- Browser drafts (`src/research/drafts.ts`) and runner artifacts both describe research intent. They are intentionally separate, and no migration contract exists.
- `localProvider` presents deterministic guidance as "assistance". It is labelled `source: 'deterministic'`, which is correct.

## Eval catalogue mapping

`.archive/active-plan/evals/catalog.json` holds the G00–G04 research-path contracts (55 in total). None of them covers the execution-state, behaviour-profile or document scenarios. EV-SM-01…23 are new, and phase 8 registers them.

## Decision updates

- **D-1, refined.** The workflow phase `deployment` records *software* deployment plans and receipts at G04, and `live` (G05) holds the *live research* plan. The user-facing Deployment stage therefore groups `deployment` and `live`. `start_live_capture` stays `external` and BLOCKed.
- **D-2, refined.** Execution state is stored *outside* the project body, in its own append-only tables keyed by project and stage. The research contract (`workflow-3`) and its compare-and-swap therefore stay unchanged. `policyVersion` is not bumped. A separate `documentContractVersion` and a SQLite `schema_version` table version the new storage. ADR 0003 records this.
- **GAPS correction.** Idempotency replay already binds the actor (`runner.ts` `#replay`). The open part is a schema migration version.
