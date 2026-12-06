# Phase 3: Trace service and artifact integration (BE-H07–H09, H11)

**Goal:** serve the authoritative Product Impact trace over the existing local API.

## Deliverables

- `server/impact.ts`: loads the scoped project through the runner and derives the trace at the runner clock. Readiness depends on dependencies (writer `needs`). Each node carries artifact references with ID, revision, digest, review and the `revises` history (BE-H08).
- `GET /api/v1/projects/:id/impact` and `GET /api/v1/projects/:id/impact/:step`, with response schemas in `http-contracts.ts`. Existing routes are unchanged (BE-H09).
- Integration tests over HTTP for the scenarios, operator read access, and regression of the full suite (BE-H11).

## Acceptance

The routes are read-only, scoped and uncached. Every response parses against `impact-1`. The `api/` suite still passes.
