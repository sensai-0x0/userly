---
id: SM-REPORT-0612
title: State-aware Research studio, final report (phases 0–9)
branch: feat/state-aware-workspace
recorded: 2026-12-06
status: complete-with-recorded-limitations
---

# Final report

## Summary

Userly now has a **Research studio**: a state-driven documentation workspace with an embedded collaborator for six stages (Ideation, Discovery, PMF, POC, Usability and Deployment).

- Each stage has exactly four execution states (`INACTIVE`, `ACTIVE`, `FINISHED`, `ERROR`) with typed reasons, and a pure reducer controls every transition.
- Each stage has its own behaviour profile and a versioned, editable document. Validated context carries forward to later stages.
- When a fact changes, only the finished stages that read it are marked stale. Nothing is regenerated automatically.
- Failures are typed, retries are bounded, cancellation reaches the provider, and interrupted runs are recovered.

The research gates, the `workflow-3` contract and the journal are unchanged.

## Architectural changes and why

| Change | Why |
| --- | --- |
| Execution state as a separate dimension stored outside the project body ([ADR 0003](../../../docs/adr/0003-execution-state-dimension.md)) | Keeps documentation progress separate from research promotion, and avoids a `workflow-3` migration. |
| Pure reducer plus a single dispatcher (`execution-reducer.ts`, `server/stage-executor.ts`) | Transitions are deterministic and testable. The model never moves a stage to `FINISHED`. |
| Stage registry of profiles and templates (`src/workflow/stages/`) | One engine serves all six stages. Policy text is defined once. Other domains can be added later as configuration. |
| Append-only revisions, sections with recorded origin, input revisions | Protects user edits, keeps conflict copies, and lets invalidation be precise. |
| Versioned SQLite tables (`schema_version`, `documents` component) | The new storage has explicit migrations, and newer databases are refused. |

## Lifecycle, state machine and AI behaviour

- The stages group the phases as follows: ideation; context and survey; pmf; design and development; usability and synthesis; deployment and live.
- There are eight primary transitions, and every other state/event pair is rejected.
- `AWAITING_INPUT` and `AWAITING_APPROVAL` are holds, not errors.
- Each stage has its own collaborator role, objective, required and optional context, prohibitions (always including real collection, external writes, publication, research approval and state mutation), completion criteria and model-call budget.
- Questions are asked only for required facts that are not already known or derivable from existing artifacts.

## Data model and API

New contracts:

- `lifecycle.ts`, `execution.ts`, `exceptions.ts`, `behaviour.ts`, `documents.ts`, `context.ts`, `runs.ts`, `stage-http-contracts.ts`

New routes are under `/api/v1/projects/:id`:

- `workspace`
- `stages/:stage` (plus `start`, `input`, `cancel`, `retry`, `reset`, `reopen`, `complete`, `approve`, `document`, `export`, `sections`, `conflicts`)
- `context`, `runs/:runId`, `activity`

[CONTRACTS.md](../../../docs/CONTRACTS.md) documents them.

## Frontend

`#studio` has:

- lifecycle navigation with badges
- one view per execution state
- a section editor that keeps your edits and cursor position when the document refreshes
- conflict resolution
- the collaborator panel with a question form
- an inspector that expands context, assumptions, unknowns, findings and history
- an activity panel with real run steps and no invented progress
- one polite live region, keyboard paths and reduced-motion support

## Observed evaluation results (Node 24.7)

| Check | Result |
| --- | --- |
| `node --test tests/*.test.ts` | 64/64 passed. Line coverage across tested files is 97.65%. |
| `npm run build` | Passed |
| `playwright test` | 16/16 passed (13 existing and 3 studio, including all six stages in the browser) |
| Strict `tsc` (server, workflow, new tests) | Passed |
| `validate_spec.py` / `run_evals.py --validate` | Passed (289 entries / 55 contracts) |
| EV-SM-01…23 | All pass with deterministic templates or fake providers ([catalog](../../../evals/state-management/catalog.json)) |
| Engine `bun run verify` | **Failed before this work started** (`TS2688 bun-types`, the engine's dev dependencies are missing in this worktree) |

## Definition of done (base.md §22)

| Item | Status | Evidence |
| --- | --- | --- |
| The application builds and starts | Done | Build passes. `server/start.ts` wires the stage service, and the e2e API starts in Playwright. |
| The lifecycle is navigable and coherent | Done | `test_studio_02` navigates all six stages without starting a run. |
| Four execution states with validated behaviour | Done | EV-SM-01/02, reducer and contract tests |
| Stage-specific AI behaviour | Done (deterministic) | EV-SM-04, the stage registry, profile schema checks |
| Context inheritance | Done | EV-SM-06/07; Discovery inherits the product vision (EV-SM-22) |
| Documents generated, edited, validated and persisted | Done | EV-SM-08/11/16, store conformance and restart test |
| Recovery from interrupted operations | Done | EV-SM-13/20 |
| Revisions and dependency invalidation | Done | EV-SM-12/17/18 and the review-fix tests |
| The frontend uses authoritative state | Done | The studio reads only the API. Browser drafts are untouched. |
| Runs without Claude Code | Done | Node service plus browser. No Claude Code dependency. |
| Required evaluations pass | Done | 64 node and 16 browser tests |
| Existing functionality preserved | Done | All 19 original node tests and 13 original browser tests pass (EV-SM-23) |
| Research integrity and approval boundaries intact | Done | Readiness separation (EV-SM-10), reviewer-only approval with an independence check, unchanged gates |
| Documentation matches the implementation | Done | ADR 0003, CONTRACTS, README, STATE, GAPS, AI-BEHAVIOUR, DOCUMENT-LIFECYCLE, ERROR-RECOVERY, `.agents/rules/state-execution.md` |
| External dependencies and limitations recorded | Done | The limitations section below |

## Remaining limitations

1. **Live-model generation is unverified.** No provider is bundled: installing `@anthropic-ai/sdk` was not permitted in this session. `server/model-provider.ts` accepts a provider registry, and `USERLY_MODEL_PROVIDER` is reserved. Until a provider exists, `model` sections are filled from templates and labelled `origin: template`. **Owner decision (2026-12-07): deferred.** The project keeps deterministic templates for now, and live-model verification is out of scope until a provider is approved.
0. **Merge into develop:** the owner will fast-forward develop from the `ui-updates` worktree (`git merge --ff-only feat/state-aware-workspace`), because this session cannot update a branch checked out there.
2. **Open review items:**
   - L3: approval has no compare-and-swap.
   - L4: snapshots read every revision, so requests slow down as history grows.
   - L5: retry reuses the most recent run's operation.
3. **Stale-but-intact upstream documents count as usable prerequisites.** This is a deliberate choice: dependants record the upstream revision and become stale when it changes.
4. **The research `projects` and `journal` tables still have no migration version.** Recorded in GAPS.
5. **The studio session token is held in memory**, so you reconnect after a reload. The documents themselves persist on the server.

## Run and verify

```sh
nvm use 24                      # Node 23.4 cannot run the .ts tests
npm test                        # 64 node tests
npm run build && npm run test:browser   # 15 Playwright tests (starts a test API on :4176)
USERLY_PRINCIPALS=/path/principals.json npm run api   # then open #studio
```

## Next decision for you

As base.md requires, stop here and ask about the **Claude plugin**. A related open decision is whether to approve adding `@anthropic-ai/sdk` for an optional model provider.
