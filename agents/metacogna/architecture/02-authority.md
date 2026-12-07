# 02 · Authority, autonomy and governance

> **Revised to [ADR 0011](../../../docs/adr/0011-advisory-runtime-supervisor.md) (accepted 2026-12-08).** The Supervisor recommends; deterministic policy authorises; capabilities execute. A Supervisor recommendation is validated data that re-enters policy evaluation. It never authorises work and never overrides the G01–G05 gate, consent or human approvals. No Supervisor is activated yet: until one is, ambiguity and conflicts go to an independent human decision. Earlier versions of this file gave the Supervisor scoped authority to authorise user work; that is superseded.

## Rights model (deny by default)
Use authenticated principals, service identities, tenant/project scopes, operation allowlists, time-bounded authorisations, budget limits and versioned policies. Validate at dispatch AND at protected side-effect boundaries. Model outputs are untrusted proposals. Revalidate authorisation on resume and material scope changes.

| Operation | Supervisor (advisory) | Main graph | MEA | CIA | Independent governance |
|---|---|---|---|---|---|
| Authorise user work | No: recommends only | Deterministic policy authorises (`evaluate_policy`, G01–G05 gate) | No | No | Policy owner sets the policy |
| Execute authorised specialists | No | Yes | No | Sandbox only | No |
| Read production observations | Scoped | Own | Scoped/redacted | Fixtures only | Scoped |
| Write provisional diagnoses / beliefs | No | No | Yes | Experiment evidence | Review |
| Recommend new evaluation/calibration | Scoped | Emit trigger | Advisory only | Advisory | Yes |
| Authorise new calibration or experiment | No by default | No | No | No | Designated independent authority |
| Revise provisional self-model | No | No | Yes, bounded | Propose | Validate promotion |
| Change evaluator rubric or holdout | No | No | Propose | Propose | Approve separate version |
| Generate candidate prompt/config/code | No | No | Propose | Sandbox if authorised | Review |
| Grant permissions / deploy | No | No | No | No | Authorised release service |

## MEA delegated autonomy — Reflective Self (accepted)
- Select diagnostic workers, query permitted trace slices and apply deterministic evaluation.
- Write append-only observations, proposed beliefs, uncertainty and self-model revisions to its own namespace.
- Recommend a bounded independent challenge of a prior diagnosis or evaluator score. Persist a pending recommendation; do not create a runnable job, issue authorisation or call a calibration/experiment executor.
- Produce prioritised improvement proposals, including requests to revise its own rubric or instrumentation; cannot approve those requests.
- Abstain, mark unknown, or request human labels when evidence is insufficient.
- Never change its own identity, runtime permissions, safety constraints, approved evaluator baselines, production model or prompts. Self-model is descriptive, not executable policy.

## Evaluation authorisation contract
Required: authorisation_id, principal, project scope, allowed trace fields, diagnostic categories, model/tool allowlist, maximum calls/cost/wall time/rounds, retention, expiry, policy version. Experiment authorisations additionally identify isolated environment, permitted change categories, dataset references and prohibited side effects.

## Promotion gates
1. Risk classification: documentation/config/prompt/model/routing/code/evaluator/security-sensitive; require explicit allowed categories. Security/permission changes are never automatically promoted.
2. Independent held-out and regression results, provenance and rollback reference.
3. Human approval default for production. Approver must differ from candidate generator; verify exact candidate digest and release manifest.
4. Release service deploys versioned artifact with restricted credentials, canary and rollback plan. Existing runs pin versions unless safety requires stop/revalidation.
5. Post-release monitor checks quality, cost and guardrails; pause/rollback via authorised mechanism.

## Prevent recursive self-evaluation
Evaluation-origin and experiment-origin traces are observable but excluded from ordinary production-trigger subscriptions. Allow explicit calibration jobs against a selected, frozen evaluator version and labelled examples; those jobs cannot trigger another calibration job. Cap depth=1 for this dedicated path, deduplicate lineage and impose per-window budgets/cooldowns. Distinguish reflection over the evaluator from unbounded recursion. Governance can authorise a later independent calibration cycle.

## Reflective Self enforcement
MEA may execute only observation, diagnosis and reflection within an existing externally authorised evaluation job. It may write provisional versions and recommend calibration. A separately authorised calibration runner (or independent evaluator) produces results; MEA consumes the results only through an approved reflection entry. MEA cannot own the calibration queue's runnable-job credentials, mint authority, initiate experiments, approve its own claims, or turn memory into executable instructions. An ImprovementProposal or CalibrationRecommendation event must never directly activate CIA or calibration. See ADR-004 and implementation/15.
