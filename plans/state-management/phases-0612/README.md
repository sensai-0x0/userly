---
id: SM-PHASES-0612
title: State-aware AI research workspace — phased delivery
source: plans/state-management/base.md
created: 2026-12-06
status: complete (see report.md)
keywords: [state-machine, execution-state, behaviour-profile, context-inheritance, artifact-versioning, invalidation, recovery]
---

# State-aware AI research workspace: phased delivery

This directory splits [base.md](../base.md) into phases you can implement and verify one at a time. Each phase has entry criteria, test-first tasks, deliverables and exit criteria. A phase's exit criteria are the next phase's entry criteria.

The phases follow these engineering rules:

- **Contracts before code.** Fix the shared types, events and schemas first, so that frontend and backend can work in parallel against them.
- **Write tests first.** Each task starts with a failing test, then the smallest change that passes, then refactoring.
- **Deliver vertical slices.** Prove one stage end to end before repeating the pattern for the others.
- **Use deterministic control.** The application owns state and policy. The LLM only proposes content.
- **Limit repair attempts.** Allow at most three targeted repairs for an unchanged failure, then record a blocker.

## Phase map

| Phase | Stage | base.md sections | Wave |
| --- | --- | --- | --- |
| [0](phase-0.md) | Baseline and discovery | §2 | — |
| [1](phase-1.md) | Specification and contracts | §1–6, §13, §21 | A |
| [2](phase-2.md) | Core domain logic | §5, §7, §8, §15 | B |
| [3](phase-3.md) | Persistence and API | §14, §17 | B |
| [4](phase-4.md) | First vertical slice: Ideation | §9, §11–12 (subset) | C |
| [5](phase-5.md) | Lifecycle expansion | §4 | D |
| [6](phase-6.md) | Resilience: invalidation, cancellation, retry, conflicts | §10, §13 | E |
| [7](phase-7.md) | Workspace UX and accessibility | §11, §12, §16 | B→E |
| [8](phase-8.md) | Evaluation and verification | §15, §19, §20 | F |
| [9](phase-9.md) | Release readiness and handover | §21–23 | F |

## Dependency graph

```mermaid
graph LR
  P0[0 Baseline] --> P1[1 Contracts]
  P1 --> P2[2 Core domain]
  P1 --> P3[3 Persistence/API]
  P1 --> P7[7 Workspace UX]
  P2 --> P4[4 Ideation slice]
  P3 --> P4
  P7 --> P4
  P4 --> P5[5 Expansion]
  P4 --> P6[6 Resilience]
  P5 --> P8[8 Evaluation]
  P6 --> P8
  P7 --> P8
  P8 --> P9[9 Release]
```

Phases 2, 3 and 7 can run in parallel once phase 1 freezes the contracts. Phase 7 starts with presentational components against fixtures and is wired to live state in phase 4. Phases 5 and 6 can overlap because they touch different files: 5 adds profiles and schemas, 6 adds runtime behaviour.

## Evaluation IDs

Each phase cites the scenarios from base.md §19 that it must make pass. Phase 8 runs all of them together.

| ID | Scenario |
| --- | --- |
| EV-SM-01 | Every permitted state transition succeeds |
| EV-SM-02 | Every prohibited transition is rejected |
| EV-SM-03 | INACTIVE never invokes a model automatically |
| EV-SM-04 | Each stage selects the correct behaviour profile |
| EV-SM-05 | Model instructions cannot authorise forbidden operations |
| EV-SM-06 | The assistant does not repeat known questions |
| EV-SM-07 | Missing optional context does not block generation |
| EV-SM-08 | Generated documents conform to their schemas |
| EV-SM-09 | Invalid model output cannot mark a stage FINISHED |
| EV-SM-10 | Documentation completion does not imply research completion |
| EV-SM-11 | User edits survive section regeneration |
| EV-SM-12 | Late model responses cannot overwrite newer revisions |
| EV-SM-13 | Cancellation preserves saved work |
| EV-SM-14 | Transient failures follow bounded retry policies |
| EV-SM-15 | Permission failures do not enter retry loops |
| EV-SM-16 | Browser refresh preserves validated documentation |
| EV-SM-17 | Changed upstream context invalidates only affected artifacts |
| EV-SM-18 | Unrelated artifacts remain unchanged |
| EV-SM-19 | Project isolation is maintained |
| EV-SM-20 | Optional integrations can fail without destroying the workspace |
| EV-SM-21 | Relevant UI states are accessible |
| EV-SM-22 | All six documentation stages run end to end |
| EV-SM-23 | Existing functionality keeps working (regression) |

## Spec and runtime differences to resolve

[AGENTS.md](../../../AGENTS.md) requires these to be recorded explicitly. Phase 1 resolves each one in an ADR.

| # | base.md says | The repository has | Proposed resolution |
| --- | --- | --- | --- |
| D-1 | Six user-facing stages | Ten workflow phases in `src/workflow/machine.ts` (`ideation` … `live`) across G01–G05 | Lifecycle stages group the existing phases. Do not replace them. |
| D-2 | Four execution states plus `status_reason` | Per-phase research states plus a derived `PhaseStatus` (`not_started`, `in_progress`, `awaiting_review`, `blocked`, `complete`) | Add execution state as a separate, independent dimension. Keep research state. Re-derive `PhaseStatus` or deprecate it. |
| D-3 | Ten typed exceptions | `WorkflowError` with HOLD/BLOCK, mapped from HTTP status, in `server/errors.ts` | Extend `WorkflowError` with a typed code catalogue. Holds stay HOLD and are never ERROR. |
| D-4 | `plans/INTEGRATION-STATE.md` | `plans/STATE.md` is authoritative | Update `plans/STATE.md` and do not create a duplicate. |
| D-5 | pytest, Hypothesis, Pydantic | TypeScript, Zod 4, `node --test`, Playwright | Use the existing stack, with `fast-check` only if property tests are needed. |
| D-6 | One configurable model adapter | `AssistanceProvider` with a deterministic `localProvider` in `server/assistance.ts` | Extend this interface. Do not add a second adapter. |
| D-7 | Live deployment research stage | AGENTS.md puts live capture outside the milestone | The Deployment stage produces planning documents only. `live` stays out of scope. |

## Commands

Use the scripts already in `package.json`, run with bun: `bun run typecheck`, `bun run test`, `bun run build`, `bun run test:browser` and `bun run contracts`. Run the engine checks with `bun run verify` from `packages/research-engine/`. Append observed results to `.archive/active-plan/harness/build-log.md` and keep [plans/STATE.md](../../STATE.md) current.

## Stop condition

After phase 9, stop and ask the user about the Claude plugin, as base.md requires. Do not commit, push or deploy without authorisation.
