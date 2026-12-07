-- Forward-only migration 002: Epoch-level ML feature view over Metacognitive_observations
-- Produces PII-free tabular features for traditional ML models (scikit-learn, XGBoost, etc.).

CREATE OR REPLACE VIEW metacognitive_epoch_features_v1 AS
SELECT
  scope,
  epoch_id,
  COUNT(*)::INT AS observation_count,
  COUNT(*) FILTER (WHERE layer = 'inner')::INT AS inner_count,
  COUNT(*) FILTER (WHERE layer = 'middle')::INT AS middle_count,
  COUNT(*) FILTER (WHERE layer = 'outer')::INT AS outer_count,
  COALESCE(
    COUNT(*) FILTER (WHERE layer = 'inner' AND classification = 'concerning')::DOUBLE PRECISION
      / NULLIF(COUNT(*) FILTER (WHERE layer = 'inner' AND classification IS NOT NULL), 0),
    0
  ) AS concerning_ratio,
  COALESCE(
    COUNT(*) FILTER (WHERE layer = 'inner' AND classification = 'interesting')::DOUBLE PRECISION
      / NULLIF(COUNT(*) FILTER (WHERE layer = 'inner' AND classification IS NOT NULL), 0),
    0
  ) AS interesting_ratio,
  COUNT(*) FILTER (WHERE pathway_action = 'continue')::INT AS action_continue_count,
  COUNT(*) FILTER (WHERE pathway_action = 'pivot')::INT AS action_pivot_count,
  COUNT(*) FILTER (WHERE pathway_action = 'hedge')::INT AS action_hedge_count,
  COUNT(*) FILTER (WHERE pathway_action = 'escalate')::INT AS action_escalate_count,
  COUNT(*) FILTER (WHERE pathway_action = 'abstain')::INT AS action_abstain_count,
  COUNT(*) FILTER (WHERE pathway_action = 'rollback')::INT AS action_rollback_count,
  COALESCE(AVG(sunk_cost_risk), 0) AS mean_sunk_cost_risk,
  COALESCE(MAX(sunk_cost_risk), 0) AS max_sunk_cost_risk,
  COALESCE(PERCENTILE_CONT(0.9) WITHIN GROUP (ORDER BY sunk_cost_risk), 0) AS p90_sunk_cost_risk,
  COUNT(*) FILTER (WHERE epistemic_status = 'challenged')::DOUBLE PRECISION / GREATEST(COUNT(*), 1) AS challenged_ratio,
  CASE
    WHEN COALESCE(AVG(sunk_cost_risk), 0) >= 0.6
     AND COUNT(*) FILTER (WHERE pathway_action IN ('pivot', 'rollback')) = 0
    THEN 1 ELSE 0
  END AS sunk_cost_trap_flag
FROM "Metacognitive_observations"
GROUP BY scope, epoch_id;
