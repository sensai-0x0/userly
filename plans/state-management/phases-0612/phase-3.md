---
id: SM-P3
title: Persistence and API
stage: implementation
wave: B
source_sections: [§14, §17]
depends_on: [SM-P1]
parallel_with: [SM-P2, SM-P7]
status: complete
keywords: [sqlite, migration, artifact-revisions, checkpoints, runs, idempotency, revision-check, project-isolation, streaming]
evals: [EV-SM-12, EV-SM-16, EV-SM-19]
---

# Phase 3: Persistence and API

## Goal

Make execution state, runs, checkpoints and versioned artifact documents durable through the existing store and HTTP service. Do not add a second persistence system or a second execution engine.

## Entry criteria

- The phase 1 contracts are frozen.
- This phase can run in parallel with phase 2 because it uses the reducer only through its contract. Integration with the reducer happens in phase 4.

## Tasks

### 3.1 Versioned schema and migration (closes the `DB_PRIVACY`/`REFRESH` gap)

- Add an explicit schema version and a forward-only migration in `server/sqlite-store.ts`.
- Migrate `workflow-3` projects to `workflow-4`. Every phase starts `INACTIVE/NOT_STARTED`, or `FINISHED/VALIDATED` where its research state is terminal and reviewed.
- Older stored data continues to load through `storedProjectSchema`.

### 3.2 Store interface (`server/store.ts`)

Extend `WorkflowStore` using the repository pattern with these operations:

- `getStageExecution` and `appendExecutionEvent`, using compare-and-swap on the revision
- `createRun`, `getRun` and `finishRun`, where a run records `runId`, `stage`, `operation`, the input revisions and its status
- `saveCheckpoint` and `latestCheckpoint`
- `appendArtifactRevision`, `getArtifact`, `listArtifactRevisions` and `getSection`. Revisions are append-only and never updated in place.

Implement the same operations in both `MemoryStore` and the SQLite store. A shared conformance suite runs against both.

### 3.3 Idempotency

- Bind each idempotency key to the actor, project, key and payload digest. This closes the actor-binding gap in GAPS.md.
- Replaying a key returns the original response. Reusing a key with a different payload or actor is rejected with `IDEMPOTENCY_CONFLICT`.

### 3.4 Revision safety

- Every mutation carries an `expectedRevision`, and a mismatch raises `REVISION_CONFLICT` as a HOLD.
- A result that arrives for a cancelled or superseded `runId` is rejected (EV-SM-12).

### 3.5 HTTP endpoints (`server/http.ts`)

- Add the capabilities from §14 under `/api/v1/projects/:id/…`, using the existing routing style and `parse()`. Validate both requests and responses.
- Suggested resources:
  - `stages`, `stages/:stage`, `stages/:stage/runs`
  - `runs/:runId`, `runs/:runId/events`, `runs/:runId/cancel`, `runs/:runId/retry`, `runs/:runId/input`
  - `artifacts/:id/revisions`, `artifacts/:id/sections/:sid/regenerate`, `artifacts/:id/validate`
  - `stages/:stage/reopen`, `evidence`, `dependencies`, `approvals`
- For run events, use chunked NDJSON or SSE over the existing `node:http` server, whichever is simpler. Provide a polling fallback through `GET runs/:runId`.
- Scope every query by project. A cross-project ID returns 404, not 403, so the response does not reveal whether the ID exists (EV-SM-19).
- Keep model credentials on the server and out of logs, as `server/auth.ts` already does.

### 3.6 Read model

- Extend `server/read-model.ts` so a single request returns the project, its stage executions, readiness and artifact headers. The workspace uses this request on load and on refresh (EV-SM-16).

## Tests to write first

- A store conformance suite run against both stores: compare-and-swap conflicts, append-only revisions, latest checkpoint, and restart persistence for SQLite.
- Idempotency cases: a same-key replay, a same key with a different payload, a same key with a different actor, and concurrent same-key requests.
- Migration tests that load a `workflow-3` fixture and check the resulting execution states.
- HTTP integration tests in `tests/workflow-http.test.ts` for each endpoint's success, contract rejection, revision conflict and cross-project 404.

## Deliverables

Extended store interface and implementations, a migration, extended HTTP routes and read model, and the tests above.

## Exit criteria

- The integration tests pass, and existing HTTP and lifecycle tests are unchanged and green (EV-SM-23).
- A restart test shows that runs, checkpoints and revisions survive.
- `/contracts` reflects the new API.

## Risks

- **Streaming complexity.** Ship polling first and add streaming only if phase 4 shows it has clear value, as §14 advises.
