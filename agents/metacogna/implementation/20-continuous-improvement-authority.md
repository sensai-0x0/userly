# 20 · Continuous improvement execution and independent authority

Reflective Self (ADR-004) is normative. MEA may recommend calibration or improvement and update provisional beliefs. It cannot convert recommendations into runnable jobs, grant itself rights, modify its evaluator, or trigger an experiment by publishing a proposal.

## Handoff protocol
| Stage | Principal | Record |
|---|---|---|
| Diagnose | MEA | Evidence-backed ImprovementProposal |
| Authorise | Independent policy/owner | ExperimentAuthorisation with exact proposal version, scope, expiry, budget, approved change classes |
| Prepare | CIA | Frozen baseline, candidate digest, development/holdout dataset refs |
| Run | Isolated worker | ExperimentResult, traces, errors, coverage |
| Validate | Independent evaluator | Regression and holdout results |
| Decide | Governance | ReleaseDecision tied to exact digest |
| Release | Separate deployment principal | Versioned manifest, canary/rollback evidence |
| Learn | MEA under authorised reflection | Provisional belief/self-model update |

Unknown authority means pending, not approved. Do not give CIA production secrets or evaluator-owned holdout labels during candidate generation. Sandbox code generation is not assumed permitted. Pin evaluation versions and use an unchanged independent reference for comparison. Report quality, safety, cost and latency per task stratum; do not hide regressions in averages. Store inconclusive and failed experiments. Limit rounds, variants, concurrency and cost; benchmark latency with controlled contention. Trace LLM candidates and judges via LangSmith. Exclude evaluator-origin traces from ordinary triggers; calibration is a distinct approved job.

## Acceptance tests
Reject a direct MEA request to launch a runnable experiment; reject expired authority, candidate digest mismatch, unapproved change category, holdout leakage, attempts at live mutation and missing trace coverage. Verify independently approved calibration evidence revises provisional self-knowledge without changing permissions or rubric. Ensure the release service alone can apply approved changes and rollback. Test no-op/rejected proposals and archive the rationale.
