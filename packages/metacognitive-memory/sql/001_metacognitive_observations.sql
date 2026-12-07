-- Forward-only migration 001: Metacognitive_observations
-- Append-only observation store for 3-loop memory & epoch ML feature extraction.
-- Keep engineering/metacognitive observations strictly separate from participant PII.

CREATE TABLE IF NOT EXISTS "Metacognitive_observations" (
  id                TEXT PRIMARY KEY,
  schema_version    TEXT NOT NULL,
  scope             TEXT NOT NULL,
  session_id        TEXT NOT NULL,
  epoch_id          TEXT NOT NULL,
  layer             TEXT NOT NULL CHECK (layer IN ('inner', 'middle', 'outer')),
  version           INTEGER NOT NULL CHECK (version > 0),
  classification    TEXT NULL CHECK (classification IN ('interesting', 'concerning', 'neutral')),
  severity          TEXT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  pathway_action    TEXT NULL CHECK (pathway_action IN ('continue', 'pivot', 'hedge', 'escalate', 'abstain', 'rollback')),
  sunk_cost_risk    DOUBLE PRECISION NULL CHECK (sunk_cost_risk >= 0 AND sunk_cost_risk <= 1),
  epistemic_status  TEXT NOT NULL CHECK (epistemic_status IN ('provisional', 'challenged', 'validated', 'superseded', 'unknown')),
  evidence_digest   TEXT NOT NULL,
  numeric_features  JSONB NOT NULL DEFAULT '{}'::jsonb,
  metadata          JSONB NOT NULL DEFAULT '{}'::jsonb,
  observed_at       TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_mc_obs_scope_epoch
  ON "Metacognitive_observations" (scope, epoch_id, observed_at);

CREATE INDEX IF NOT EXISTS idx_mc_obs_scope_session_layer
  ON "Metacognitive_observations" (scope, session_id, layer, observed_at);
