-- Forward-only migration 003: Supporting 3-loop tables (inner, middle, outer)
-- Keep engineering/metacognitive memory strictly separate from participant PII.

CREATE TABLE IF NOT EXISTS metacognitive_inner_events (
  id                TEXT PRIMARY KEY,
  schema_version    TEXT NOT NULL,
  scope             TEXT NOT NULL,
  session_id        TEXT NOT NULL,
  epoch_id          TEXT NOT NULL,
  occurred_at       TIMESTAMPTZ NOT NULL,
  tags              JSONB NOT NULL DEFAULT '[]'::jsonb,
  summary           TEXT NOT NULL,
  evidence_digest   TEXT NOT NULL,
  sunk_cost         JSONB NOT NULL,
  classification    TEXT NOT NULL CHECK (classification IN ('interesting', 'concerning', 'neutral')),
  severity          TEXT NOT NULL CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  sunk_cost_risk    DOUBLE PRECISION NOT NULL CHECK (sunk_cost_risk >= 0 AND sunk_cost_risk <= 1)
);

CREATE INDEX IF NOT EXISTS idx_mc_inner_scope_epoch
  ON metacognitive_inner_events (scope, epoch_id, occurred_at);

CREATE TABLE IF NOT EXISTS metacognitive_session_checkpoints (
  id                  TEXT PRIMARY KEY,
  schema_version      TEXT NOT NULL,
  scope               TEXT NOT NULL,
  session_id          TEXT NOT NULL,
  epoch_id            TEXT NOT NULL,
  version             INTEGER NOT NULL CHECK (version > 0),
  active_pathway      TEXT NOT NULL,
  phase               TEXT NOT NULL,
  event_ids           JSONB NOT NULL DEFAULT '[]'::jsonb,
  checkpoint_summary  TEXT NOT NULL,
  created_at          TIMESTAMPTZ NOT NULL,
  expires_at          TIMESTAMPTZ NULL
);

CREATE INDEX IF NOT EXISTS idx_mc_middle_scope_session
  ON metacognitive_session_checkpoints (scope, session_id, created_at);

CREATE TABLE IF NOT EXISTS metacognitive_outer_themes (
  id                    TEXT NOT NULL,
  version               INTEGER NOT NULL CHECK (version > 0),
  schema_version        TEXT NOT NULL,
  scope                 TEXT NOT NULL,
  theme_key             TEXT NOT NULL,
  interpretation        TEXT NOT NULL,
  status                TEXT NOT NULL CHECK (status IN ('provisional', 'challenged', 'validated', 'superseded', 'unknown')),
  supporting_refs       JSONB NOT NULL DEFAULT '[]'::jsonb,
  counterevidence_refs  JSONB NOT NULL DEFAULT '[]'::jsonb,
  supersedes_id         TEXT NULL,
  epoch_ids             JSONB NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (id, version)
);

CREATE INDEX IF NOT EXISTS idx_mc_outer_scope_theme
  ON metacognitive_outer_themes (scope, theme_key, created_at);
