-- Gold / Analytics ETL Views & Materialized Views (PII-FREE)
-- Strictly excludes research_api.participants encrypted/raw contact fields and raw evidence text.

CREATE SCHEMA IF NOT EXISTS analytics;

-- 1. Daily LLM Usage & Cost Mart (from llm.llm_attempts)
CREATE MATERIALIZED VIEW IF NOT EXISTS analytics.mv_llm_daily_usage AS
SELECT
  tenant_id,
  project_id,
  day,
  COUNT(*)::integer AS total_attempts,
  COUNT(*) FILTER (WHERE status = 'succeeded')::integer AS succeeded_attempts,
  COUNT(*) FILTER (WHERE status = 'failed')::integer AS failed_attempts,
  COUNT(*) FILTER (WHERE status = 'cancelled')::integer AS cancelled_attempts,
  COUNT(*) FILTER (WHERE status = 'unknown')::integer AS unknown_attempts,
  COALESCE(SUM(billed), 0)::bigint AS billed_micro_usd,
  COALESCE(SUM(held), 0)::bigint AS held_micro_usd
FROM llm.llm_attempts
GROUP BY tenant_id, project_id, day
WITH DATA;

CREATE UNIQUE INDEX IF NOT EXISTS uq_mv_llm_daily_usage
  ON analytics.mv_llm_daily_usage (tenant_id, project_id, day);

-- 2. Studio Stage Throughput Mart (from studio.stage_runs, stage_documents, stage_approvals)
CREATE MATERIALIZED VIEW IF NOT EXISTS analytics.mv_stage_throughput AS
SELECT
  e.project_id,
  e.stage,
  e.state AS current_state,
  e.revision AS current_revision,
  COALESCE(r.total_runs, 0)::integer AS total_runs,
  COALESCE(r.finished_runs, 0)::integer AS finished_runs,
  COALESCE(r.failed_runs, 0)::integer AS failed_runs,
  COALESCE(d.document_revisions, 0)::integer AS document_revisions,
  COALESCE(a.approvals, 0)::integer AS approvals
FROM studio.stage_executions e
LEFT JOIN (
  SELECT
    project_id,
    stage,
    COUNT(*) AS total_runs,
    COUNT(*) FILTER (WHERE status = 'finished') AS finished_runs,
    COUNT(*) FILTER (WHERE status = 'failed') AS failed_runs
  FROM studio.stage_runs
  GROUP BY project_id, stage
) r ON r.project_id = e.project_id AND r.stage = e.stage
LEFT JOIN (
  SELECT project_id, stage, COUNT(*) AS document_revisions
  FROM studio.stage_documents
  GROUP BY project_id, stage
) d ON d.project_id = e.project_id AND d.stage = e.stage
LEFT JOIN (
  SELECT project_id, stage, COUNT(*) AS approvals
  FROM studio.stage_approvals
  GROUP BY project_id, stage
) a ON a.project_id = e.project_id AND a.stage = e.stage
WITH DATA;

CREATE UNIQUE INDEX IF NOT EXISTS uq_mv_stage_throughput
  ON analytics.mv_stage_throughput (project_id, stage);

-- 3. Metacognitive Epoch Feature Mart (from memory.metacognitive_observations)
-- Honors minimum sample size (>= 5) before claiming sufficient rates.
CREATE MATERIALIZED VIEW IF NOT EXISTS analytics.mv_metacognitive_epoch_features AS
SELECT
  scope,
  epoch_id,
  COUNT(*)::integer AS sample_size,
  CASE WHEN COUNT(*) >= 5 THEN 'sufficient' ELSE 'unknown' END AS sufficiency_status,
  CASE
    WHEN COUNT(*) >= 5
    THEN (COUNT(*) FILTER (WHERE classification = 'concerning')::double precision / COUNT(*))
    ELSE NULL
  END AS concerning_rate,
  CASE
    WHEN COUNT(*) >= 5
    THEN (COUNT(*) FILTER (WHERE classification = 'interesting')::double precision / COUNT(*))
    ELSE NULL
  END AS interesting_rate,
  CASE
    WHEN COUNT(*) >= 5
    THEN (COUNT(*) FILTER (WHERE pathway_action = 'pivot')::double precision / COUNT(*))
    ELSE NULL
  END AS pivot_rate,
  CASE
    WHEN COUNT(*) >= 5
    THEN AVG(sunk_cost_risk)
    ELSE NULL
  END AS mean_sunk_cost_risk,
  COUNT(*) FILTER (WHERE epistemic_status = 'challenged')::integer AS challenged_count,
  MIN(observed_at) AS first_observed_at,
  MAX(observed_at) AS last_observed_at
FROM memory.metacognitive_observations
GROUP BY scope, epoch_id
WITH DATA;

CREATE UNIQUE INDEX IF NOT EXISTS uq_mv_metacognitive_epoch_features
  ON analytics.mv_metacognitive_epoch_features (scope, epoch_id);

-- 4. Project Operational Activity View (live, non-PII)
CREATE OR REPLACE VIEW analytics.v_project_activity AS
SELECT
  p.id AS project_id,
  p.mode,
  p.revision,
  p.created_at,
  p.updated_at,
  (SELECT COUNT(*)::integer FROM workflow.journal j WHERE j.project_id = p.id) AS journal_entries,
  (SELECT COUNT(*)::integer FROM workflow.audit a WHERE a.project_id = p.id) AS denied_attempts,
  (SELECT COUNT(*)::integer FROM studio.stage_executions se WHERE se.project_id = p.id) AS stages_initialized
FROM workflow.projects p;

-- 5. Raw Quarantine Disposition Summary View (live, non-PII)
CREATE OR REPLACE VIEW analytics.v_quarantine_summary AS
SELECT
  tenant_id,
  source_system,
  disposition,
  reason_code,
  COUNT(*)::integer AS record_count,
  MAX(created_at) AS latest_at
FROM raw.ingest_quarantine
GROUP BY tenant_id, source_system, disposition, reason_code;
