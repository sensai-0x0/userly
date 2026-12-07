# Phase 3: Trace service and artifact integration (BE-H07–H09, H11)

**Goal:** serve the authoritative Product Impact trace over the existing local API.

## Deliverables

- `server/impact.ts`: loads the scoped project through the runner and derives the trace at the runner clock. Readiness depends on dependencies (writer `needs`). Each node carries artifact references with ID, revision, digest, review and the `revises` history (BE-H08).
- `GET /api/v1/projects/:id/impact` and `GET /api/v1/projects/:id/impact/:step`, with response schemas in `http-contracts.ts`. Existing routes are unchanged (BE-H09).
- Integration tests over HTTP for the scenarios, operator read access, and regression of the full suite (BE-H11).

## Acceptance

The routes are read-only, scoped and uncached. Every response parses against `impact-1`. The `api/` suite still passes.

## Outcome

**Status:** done. `WorkflowRunner.impact` loads the scoped project and derives the trace at the runner clock. `server/impact.ts` adds per-artifact lineage by reusing `inspectLineage`. The routes are `GET` only, and other methods return `ROUTE_NOT_FOUND`. The HIGH priority acceptance gate is met for the backend: v1.0 routes and data are unchanged (29 browser cases, 86 `api/` tests and the contract check pass), and the frontend has a validated contract, fixtures and a live route to build against.

Deviation: these routes were written before their HTTP test, so this phase was not strictly test-first. The test covers every acceptance item above.
