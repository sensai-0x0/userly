---
id: SM-P4
title: First vertical slice — Ideation
stage: integration
wave: C
source_sections: [§4 Stage 1, §9, §11, §12, §15]
depends_on: [SM-P2, SM-P3, SM-P7]
status: complete
keywords: [vertical-slice, ideation, structured-output, model-adapter, template, end-to-end]
evals: [EV-SM-03, EV-SM-04, EV-SM-08, EV-SM-09, EV-SM-16, EV-SM-23]
---

# Phase 4: First vertical slice, Ideation

## Goal

Run one stage through the real frontend and backend: initialise, start, gather context, generate, validate, persist and complete. Phase 5 copies this pattern rather than building another engine.

## Entry criteria

- The phase 2 reducer and registry are green.
- The phase 3 store and API are green.
- Phase 7's state components work against fixtures.

## Tasks

### 4.1 Ideation profile and schema

- Write the `ideation` behaviour profile with the role "Product strategist" and the eight outputs listed in §4 Stage 1.
- Write the `ideation` document schema with required sections, and decide which sections come from deterministic templates and which need model synthesis.

### 4.2 Generation adapter (`server/assistance.ts`)

- Extend `AssistanceProvider` with `generate(request, signal) → structured output`.
- `localProvider` fills template sections deterministically and labels them `origin: template` (§15).
- An optional model provider is enabled only by server-side configuration. When none is configured, the adapter returns a clear `MODEL_UNAVAILABLE` state rather than a fake result.

### 4.3 Run orchestrator (`server/runner.ts`)

- Add one registered action dispatcher. It loads state, calls the reducer from phase 2, performs the effects through the store and adapter, and appends events.
- Effects run in this order:
  1. persist a checkpoint
  2. compose instructions
  3. call the provider with a timeout and an `AbortSignal`
  4. validate with Zod
  5. append an artifact revision
  6. emit `VALIDATE_OUTPUT`
  7. on success, allow `COMPLETE`
- Invalid output is never written as a canonical revision (EV-SM-09). In this phase it moves the run to `ERROR/FAILED`. Phase 6 adds repair.
- Gate evaluation from `server/gate.ts` stays mandatory for execute and finalise actions.

### 4.4 Wire the workspace to live state

- Connect lifecycle navigation, the Ideation artifact workspace, the collaborator panel and the status display to the read model and run endpoints from phase 3.
- Opening the stage makes no model call (EV-SM-03).

### 4.5 Markdown export

- Add Markdown export for the Ideation document, using the existing artifact conventions.

## Tests to write first

- A server integration test: a fixture project goes from Ideation `INACTIVE` through `START` and a deterministic generation to `VALIDATE`, then `FINISHED`. The artifact revision is persisted and survives a restart.
- An integration test where the adapter returns a schema-invalid fixture: the stage does not reach `FINISHED` and no canonical revision exists (EV-SM-09).
- A Playwright test in `tests/browser/` that opens the stage, confirms no generation request was sent, starts generation, sees the `GENERATING` then `VALIDATING` reasons, sees `FINISHED`, reloads, and finds the document still present (EV-SM-16).
- All existing Playwright and node tests still pass (EV-SM-23).

## Deliverables

The Ideation profile and schema, the `generate()` adapter with its deterministic provider, the runner dispatcher, the live-wired workspace for one stage, export, and the tests.

## Exit criteria

- The end-to-end test passes on the real built app through `bun run build` and `bun run test:browser`.
- STATE.md has a new row: "Ideation vertical slice — verified with deterministic provider". Do not claim live-model verification.

## Risks

- **Fixture success mistaken for model integration.** Record verification as deterministic-only until the opt-in smoke test in phase 8 runs.
- **Browser drafts colliding with runner artifacts.** Keep them separate, as AGENTS.md requires. Migrating drafts is out of scope.
