---
id: SM-P6
title: Resilience — invalidation, cancellation, retry and conflicts
stage: hardening
wave: E
source_sections: [§10, §13, §17, §9 section-level regeneration]
depends_on: [SM-P4]
parallel_with: [SM-P5]
status: complete
keywords: [dependency-invalidation, stale, cancellation, abort-signal, bounded-retry, repair, revision-conflict, section-regeneration]
evals: [EV-SM-11, EV-SM-12, EV-SM-13, EV-SM-14, EV-SM-15, EV-SM-17, EV-SM-18, EV-SM-20]
---

# Phase 6: Resilience

## Goal

Make failure, change and interruption predictable. Recovery must never lose valid work or loop without bound.

## Entry criteria

- The phase 4 runner dispatcher exists.
- Phase 5 can run in parallel because this phase only touches runtime modules.

## Tasks

### 6.1 Dependency-based invalidation (§10)

- Reuse the dependency graph and planner in `src/workflow/propagation.ts`, which today only plans and never executes.
- Add an executed path: when a context item or artifact changes, find the artifacts whose `inputRevisions` refer to it. Then move their stages from `FINISHED` to `INACTIVE/STALE`, with a reason that names the changed item.
- Keep content and revision history. Do not regenerate automatically.
- Offer targeted updates through the existing human/agent propagation plan view.
- Make sure the existing reopen and consent-withdrawal supersession reach the same code path.

### 6.2 Cancellation

- Thread the `AbortSignal` from `runs/:runId/cancel` through the runner to the provider.
- A cancelled run moves to `INACTIVE/CANCELLED` and keeps its last valid checkpoint.
- A late result for a cancelled run is rejected (EV-SM-12, EV-SM-13).

### 6.3 Bounded retry and repair (§13)

- Drive retries from the policy table in phase 1's `exceptions.ts`:
  - `RATE_LIMITED` and `MODEL_TIMEOUT` back off with jitter, up to `maxAttempts`.
  - `INVALID_MODEL_OUTPUT` and `SCHEMA_VALIDATION_FAILED` get one targeted repair call that receives only the failing fields, then `ERROR`.
  - `AUTHORIZATION_DENIED` and configuration errors are never retried (EV-SM-15).
- Record the retry count in run telemetry.

### 6.4 Section-level regeneration

- Regenerate a single section. Its `origin: user` content is never replaced unless the user explicitly asks for replacement (EV-SM-11).
- The regeneration uses the revision it was based on, and a mismatch raises `REVISION_CONFLICT`.

### 6.5 Revision conflicts

- Handle a conflict by keeping both versions and offering a resolution through the API and UI. Never overwrite silently.

### 6.6 Optional integration failure

- When a model provider or tool is unavailable, the run degrades to `TOOL_UNAVAILABLE` or `MODEL_UNAVAILABLE` and offers a deterministic fallback.
- The workspace and saved documents stay usable (EV-SM-20).

### 6.7 Interrupted run recovery

- On startup, find runs left `ACTIVE` with no live process and mark them `ERROR` with reason `INTERRUPTED`. Do not use `PERSISTENCE_FAILURE` for this. Recovery resumes from the last checkpoint.

## Tests to write first

- Invalidation: change the intended audience, and personas, PMF hypotheses and the usability protocol go `STALE` while unrelated artifacts keep their revision (EV-SM-17, EV-SM-18). This is the scenario from base.md §5.
- Cancellation midway through a fixture stream: the checkpoint is kept, and a late result returns 409 (EV-SM-13, EV-SM-12).
- Retry: a fake provider throws `RATE_LIMITED` N times, and the run stops at `maxAttempts`. An `AUTHORIZATION_DENIED` error is attempted exactly once (EV-SM-14, EV-SM-15).
- A section regeneration test showing a user-edited sibling section is unchanged (EV-SM-11).
- Startup recovery of an orphaned run.

## Deliverables

The invalidation executor, cancellation plumbing, the retry and repair engine, section regeneration, conflict handling, startup recovery, and their tests.

## Exit criteria

- All listed evals pass.
- No unbounded loop is possible. Each retry path has a tested upper limit.
- STATE.md moves the "Change propagation" row from "Planning only" to "Executed invalidation (no auto-regeneration)".
