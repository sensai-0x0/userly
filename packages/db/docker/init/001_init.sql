-- Userly PostgreSQL bootstrap (pgvector/pgvector:pg17)
-- Right-sized medallion + bounded-context schema layout:
--   raw          : Immutable ingest staging & quarantine (unmapped/external payloads)
--   workflow     : Authoritative research workflow projects, journal (CAS), redacted audit
--   studio       : Documentation lifecycle stages, runs, append-only documents, context, approvals
--   llm          : Model invocation snapshots, tasks, attempts, events, instructions
--   research_api : Isolated participant PII, consent decisions, evidence segments, jobs, webhooks (ADR 0004)
--   memory       : Strictly PII-free 3-loop metacognitive observations, epistemic claims, checkpoints
--   analytics    : Non-PII ETL views and materialized rollups for operational & epoch analytics

CREATE EXTENSION IF NOT EXISTS vector;
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE SCHEMA IF NOT EXISTS raw;
CREATE SCHEMA IF NOT EXISTS workflow;
CREATE SCHEMA IF NOT EXISTS studio;
CREATE SCHEMA IF NOT EXISTS llm;
CREATE SCHEMA IF NOT EXISTS research_api;
CREATE SCHEMA IF NOT EXISTS memory;
CREATE SCHEMA IF NOT EXISTS analytics;

COMMENT ON SCHEMA raw IS 'Bronze layer: immutable staging & quarantine for unmapped/external ingest payloads (no cross-tenant leakage).';
COMMENT ON SCHEMA workflow IS 'OLTP: authoritative workflow projects, CAS journal, and redacted deny audit (server/store.ts).';
COMMENT ON SCHEMA studio IS 'OLTP: documentation lifecycle executions, runs, append-only document revisions, context, approvals (ADR 0003).';
COMMENT ON SCHEMA llm IS 'OLTP: model invocation snapshots, tasks, budget-tracked attempts, durable SSE events, redacted instructions (ADR 0006).';
COMMENT ON SCHEMA research_api IS 'OLTP (PII boundary): participants, consent decisions, evidence segments, jobs, syntheses, webhooks (ADR 0004).';
COMMENT ON SCHEMA memory IS 'PII-free 3-loop metacognitive observations, epistemic claim ledger, and session checkpoints.';
COMMENT ON SCHEMA analytics IS 'Gold layer: non-PII ETL SQL views and materialized views for stage throughput, LLM cost/latency, and epoch metrics.';
