# ADR 0007 — PostgreSQL + Drizzle ORM Storage, Memory & Right-Sized ETL Architecture

**Status:** Proposed (addresses `RD-02` in `plans/refactor/DECISIONS.md`; SQLite defaults remain active and unchanged until owner approval)  
**Date:** 2026-12-07

## Context

Userly currently persists state across four separate SQLite stores (`server/sqlite-store.ts`, `server/stage-sqlite-store.ts`, `server/llm-sqlite-store.ts`, and `api/src/repositories/sqlite/`) while introducing a 3-loop metacognitive memory package (`packages/metacognitive-memory/`) and epistemic memory model (`agents/metacogna/architecture/05-epistemic-memory.md`).

We want a right-sized database and ETL architecture capable of supporting transactional CRUD, append-only revision history, isolated participant PII, structured/vector memory retrieval, and non-PII operational/epoch analytics — without deploying heavy external warehouse or orchestration infrastructure.

## Decision

1. **PostgreSQL 17 with `pgvector` in Docker Compose (`docker-compose.yml`)**:
   - Uses `pgvector/pgvector:pg17`, bound strictly to `127.0.0.1` for local development.
   - Enables `vector` and `pgcrypto` extensions at bootstrap (`packages/db/docker/init/001_init.sql`).

2. **Shared Drizzle ORM package (`packages/db/`)**:
   - Stays 100% TypeScript (`drizzle-orm` + `postgres.js` + `drizzle-kit`), keeping a single language across `server/`, `api/`, and `src/workflow/`.
   - Preserves existing SQLite stores behind repository ports (`WorkflowStore`, `StageStore`, `api/` ports, `ObservationPort`) so zero existing tests or workflows break.

3. **Seven-Schema Medallion & Bounded-Context Layout**:
   - `raw` (Bronze): Immutable staging & quarantine (`ingest_quarantine`, `raw_webhook_receipts`) for unmapped/external payloads per `MASTER_PROMPT_v0.3.md`.
   - `workflow` (OLTP): Authoritative projects, atomic CAS journal, and redacted deny audit (`server/store.ts`).
   - `studio` (OLTP): 6-stage documentation lifecycle executions, runs, append-only document revisions, context, approvals, commands (ADR 0003).
   - `llm` (OLTP): Tenant/project-scoped context snapshots, tasks, budget-tracked attempts, durable SSE events, redacted instructions (ADR 0006).
   - `research_api` (OLTP — PII Boundary): Isolated participant records (encrypted contact fields), consent decisions, evidence segments, jobs, syntheses, evaluations, webhooks (ADR 0004).
   - `memory` (PII-free): 3-loop `metacognitive_observations`, append-only `epistemic_claims` (with optional `vector(1536)` embedding), and TTL-bounded `session_checkpoints`.
   - `analytics` (Gold ETL): `etl_runs` watermark ledger plus non-PII SQL views and materialized views (`mv_llm_daily_usage`, `mv_stage_throughput`, `mv_metacognitive_epoch_features`, `v_project_activity`, `v_quarantine_summary`) refreshed via `packages/db/src/etl.ts`.

4. **OpenAPI 3.1.0 Contract Generation**:
   - `scripts/export-openapi.ts` (`bun run openapi`) emits `docs/openapi/workflow_openapi.yaml` (OpenAPI 3.1.0 / JSON Schema 2020-12) directly from the authoritative Zod contracts in `src/workflow/` and `src/llm/`.
   - `external_openapi.yaml` remains the authoritative OpenAPI 3.1.0 spec for `api/` (ADR 0004).

## Consequences

- **Positive:** Clear PII isolation between `research_api` and `memory`/`analytics`; single-container local setup; typed Drizzle schemas with forward-only SQL migrations; zero drift between Zod runtime validation and OpenAPI 3.1.
- **Follow-up:** Implement concrete Drizzle repository adapters behind `WorkflowStore`, `StageStore`, `api/` repository ports, and `ObservationPort` once `RD-02` is accepted by the owner.
