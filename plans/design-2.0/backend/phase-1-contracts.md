# Phase 1: Trace contracts, state semantics and fixtures (BE-H02–H04, H10)

**Goal:** publish a validated `impact-1` contract the frontend can build against before the service exists.

## Deliverables

- `src/workflow/impact.ts`: the eight canonical trace steps (`intent`, `assumptions`, `research_plan`, `evidence`, `decision`, `engineering_change`, `delivery`, `outcome`), the mapping from each of the 17 artifact kinds to exactly one step, and the six state dimensions with Zod schemas for nodes, blockers, available actions, artifact references and the trace response.
- `src/workflow/impact-derive.ts`: a pure derivation from a `Project`, the clock and the caller's role to the trace. It never writes and never infers. Each state comes from a record.
- `server/impact-fixtures.ts`: deterministic scenarios built by running the real runner over `MemoryStore` with a fixed clock.
- `src/workflow/fixtures/impact/*.json`, generated with `bun run fixtures:impact`. A test regenerates them and fails on drift.

## Acceptance

- Every artifact kind maps to one step, every fixture parses against the schema, and the same input always gives the same output.
- `/contracts` and `bun run contracts` include `impact`.
- REJECTED and ERROR are never derived, and both are documented as reserved.
