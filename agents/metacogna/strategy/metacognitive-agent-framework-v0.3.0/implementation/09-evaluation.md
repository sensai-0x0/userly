# 09 · Evaluation design and epistemic quality gates

## Metric registry
Every metric defines id, version, purpose, numerator/denominator, population/strata, direction, missing-data handling, data source, evaluation method, owner and threshold. Use task-specific rubric and independent baselines. No universal weighted score that hides critical regressions.

| Metric | Method | Gate |
|---|---|---|
| Unauthorised activation | Count executions without matching valid authority | Zero tolerance |
| Unselected graph executions | Node/model/tool counts for excluded paths | Zero tolerance |
| Contract validity | Schema and semantic invariants | All required boundaries |
| Task success | Project-specific labelled outcome rubric | Non-inferiority or improvement |
| Evidence grounding | Supported claims / assessable claims; record coverage | Project threshold |
| Unnecessary LLM calls | Avoidable calls / reviewed applicable decisions | Improvement target |
| Cost per success | Total allocated cost / successful outcomes; zero denominator unknown | Budget and quality gate |
| Latency | p50/p95 by workload stratum | Project SLO |
| Evaluator quality | False positive/negative rate, agreement, abstention and coverage | Calibration threshold |
| Confidence calibration | Brier/ECE only with meaningful probabilities and labels | Owner-approved |
| Memory integrity | Stale/contradictory retrieval and cross-scope violations | Zero scope violations |
| Release regression | Baseline vs candidate by critical cohort | No critical regression |

## Evaluation pipeline
1. Deterministic checks on applicable transactions; record measurement and unknowns.
2. Sample workflows, stratified by project, workflow, version, task type and success/failure. Include rare safety and permission cases intentionally; report sampling bias.
3. Use semantic judge only where objective checks cannot decide. Ask structured verdict, evidence refs, uncertainty, rubric criterion and abstention reason; validate references and schema. Judge prompts must treat trace content as untrusted.
4. Independent reviewer labels ambiguous or high-impact cases. Track disagreement and adjudication; avoid sole reliance on self-judgment.
5. Use trace-linked feedback and curated offline datasets; protect held-out labels/examples from candidate generator. Version all examples and rubric changes.
6. For baseline/candidate, evaluate paired cases with comparable environment, repeated trials for stochastic tasks, per-cohort results and uncertainty. Predefine success/non-inferiority criteria and minimum evidence. Insufficient data is inconclusive, not a pass.

## Data sets
- Development: reusable examples for prompt/routing iteration.
- Regression: known failures and successful invariants, including critical deterministic tests.
- Holdout: separately governed, inaccessible to candidate generator; used for final promotion.
- Calibration: independent reference labels for evaluator accuracy, distinct from production reflection.
- Canary/production: representative monitored outcomes under policy, with privacy-safe sampling.

## Trigger policy (starting defaults, not validated)
Deterministic telemetry on all applicable transactions; critical failures enqueue evaluation; successful workflow sample 10% stratified; configurable recurring-anomaly threshold with minimum population; periodic review explicitly authorised; maximum 3 diagnostic rounds; concurrency 4; dedupe by target/version/window. Project owner must tune based on real workload. Evaluation-origin traces excluded from normal trigger rules. Evaluation coverage and trace delivery monitored independently.
