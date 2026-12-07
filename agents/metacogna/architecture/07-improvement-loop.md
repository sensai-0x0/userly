# 07 · Incremental improvement and experimentation

## Improvement unit
Prefer one falsifiable, narrowly scoped change per experiment: prompt fragment, deterministic rule, retrieval policy, model selection, tool adapter, retry setting, evaluation rubric or graph edge. Code changes require explicit sandbox authorisation. Change one factor initially unless interactions justify a planned factorial experiment. Maintain a stable baseline and pinned manifests. Never train on or expose held-out cases to candidate generation.

## Three learning timescales
| Loop | Trigger | Output | Authority |
|---|---|---|---|
| Inner | Every applicable transaction | Metrics, validation, immediate bounded retry | Existing runtime policy |
| Middle | Completion/failure or representative sample | Workflow assessment, diagnosis, claims | Evaluation policy |
| Outer | Recurring pattern, material anomaly or approved review | Experiment hypothesis, self-model delta, promotion proposal | Experiment/governance policy |

```mermaid
flowchart TD
 A[Observe and evaluate] --> B[Prioritise evidence-backed hypothesis]
 B --> C[Freeze baseline and scope]
 C --> D[Generate small candidates]
 D --> E[Static and security gates]
 E --> F[Send sandbox evaluation jobs]
 F --> G[Compare paired results]
 G --> H{Development gates pass?}
 H -->|No| I[Record failed attempt]
 I --> J{Budget and new evidence?}
 J -->|Yes| D
 J -->|No| K[Archive learning]
 H -->|Yes| L[Independent held-out and regression gates]
 L -->|Fail| K
 L -->|Pass| M[Promotion proposal]
 M --> N[Human governance]
 N -->|Approved| O[Release service and canary]
 N -->|Rejected| K
 O --> P[Measure post-release outcomes]
 P -->|Regression| Q[Authorised rollback]
 P -->|Stable| R[Validate learning and self-model]
 Q --> R
```

## Proposal and experiment protocol
- Rank proposals by demonstrated impact, frequency, evidence strength, risk, expected cost and reversibility. Do not equate frequency with causation. Include alternative explanations.
- Freeze released baseline, task strata, dataset versions, evaluator version, thresholds and candidate scope before experiment. Select minimum coverage/sample criteria using owner-approved statistical plan; if insufficient, return inconclusive.
- Generate candidates with isolated credentials and restricted tools; use fake or approved sanitised fixtures for side effects. No real customer writes, production secrets or unrestricted network in experiment environment.
- Use Send for independent candidate/case evaluation; enforce concurrency, budgets and stable ids. For latency benchmarks, control resource contention. Repeat stochastic runs where needed; compare paired cases and record variability.
- Evaluate task quality, regressions across affected agents, safety/privacy/permissions, cost and latency. Hard guardrails are non-compensatory: cheaper cannot excuse unauthorised activation or degraded critical quality.
- Independent holdout access is read-only and not exposed to optimiser; failed holdout informs a high-level failure category, not iterative tuning on holdout examples. Rotate holdout under governance if contaminated.
- Publish candidate digest, baseline, dataset, result refs, uncertainty, risks, rollout and rollback. Human production approval default; no auto-promotion initially.
- Monitor release against representative baseline and guardrails. Record successful, failed and inconclusive experiments. Promote learning only at supported scope, not universal claims.

## Incremental maturity
Level 0 observe; L1 deterministic scoring; L2 diagnostic proposals; L3 isolated prompt/config experimentation; L4 explicitly authorised code experiments and PR preparation; L5 controlled low-risk auto-promotion only if separately approved with proven safeguards. The MEA is fixed at advisory Reflective Self (L2 operational authority); L3+ refers only to separately authorised CIA experiments. Initial CIA prompt/config experimentation is proposed, human production approval is the conservative default, and code/auto-promotion remain pending. Maturity is per project and change category, not a single global switch.
