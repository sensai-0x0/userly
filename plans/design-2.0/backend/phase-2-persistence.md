# Phase 2: Versioned persistence and project isolation (BE-H05, H06)

**Goal:** close the GAPS H item for unversioned workflow tables without changing stored data, and prove isolation.

## Deliverables

- Forward-only migrations in `server/sqlite-store.ts`, recorded in the shared `schema_version` table under the `workflow` component. Migration 1 adopts the existing tables (`IF NOT EXISTS`), so existing databases load unchanged. A database written by a newer version is refused.
- Tests: a fresh database, an existing v1.0 database file (tables created without `schema_version`), idempotent re-open, refusal of a newer version, and the workflow and documents components coexisting in one file.
- Isolation tests: cross-project reads of projects, artifacts, evidence and the trace return 403, and artifact inputs never resolve outside their project.

## Acceptance

Existing rows load unchanged, and all previous tests pass.

## Outcome

**Status:** done. Migration logic moved into `server/sqlite-migrations.ts` and is shared by both stores. The documents store keeps its `migrate` and `migrations` exports and behaves exactly as before. The PRAGMAs now run outside the migration transaction, because SQLite cannot change the journal mode inside one. Isolation is proven at the runner and in the derivation. HTTP route isolation for the trace is tested in phase 3, when the routes exist.
