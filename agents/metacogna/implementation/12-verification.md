# 12 · Verification and worked example

## Acceptance tests
| ID | Test | Required outcome |
|---|---|---|
| T01 | Explicit authorised request | No routing LLM needed |
| T02 | Nonselected workflows | Zero node/model/tool calls |
| T03 | LLM proposes prohibited workflow | Deterministic rejection |
| T04 | Parallel fan-out, shuffled results | Stable merge and expected-task coverage |
| T05 | Duplicate delivery/retry | One logical durable outcome, no duplicate side effect |
| T06 | Crash before/after outbox commit | No lost committed event; safe recovery |
| T07 | Interrupted workflow resume | Authenticated decision and idempotent side effects |
| T08 | Every provider path incl judges/fallback | Traced observable call with correct origin |
| T09 | Trace export failure | Explicit degraded state or policy block; no secret leakage |
| T10 | Cross-project/tenant access | Denied and audited |
| T11 | Contradictory evidence | Prior claim challenged, historical version intact |
| T12 | No evidence for causal claim | Hypothesis/unknown, not validated fact |
| T13 | Evaluator error against reference label | Provisional self-model limitation revised |
| T14 | MEA-generated trace/event | No ordinary recursive evaluation trigger |
| T15 | Authorised calibration | Bounded job, no nested calibration |
| T16 | Candidate attempts production write | Denied by credentials and policy |
| T17 | Holdout leakage attempt | Denied; contaminated dataset quarantined |
| T18 | Cheaper candidate fails critical rubric | Promotion rejected |
| T19 | Insufficient evidence | Inconclusive result |
| T20 | Wrong candidate digest / unapproved release | Release rejected |
| T21 | Canary regression | Authorised rollback, evidence retained |
| T22 | In-flight run during release | Pinned configuration retained unless safety policy intervenes |
| T23 | Downstream product evidence | Targeted upstream proposal; no unauthorised activation |
| T24 | User task succeeds but telemetry degraded | No silent loss; project degradation policy applied |

## Worked example (illustrative, not measured)
1. Userly market research completes. Trace records repeated LLM classification for explicit workflow requests. Transaction evaluator records calls and latency; workflow outcome is successful.
2. Policy selects a cohort of 100 synthetic labelled requests. MEA observes the pattern and records provisional claim: explicit requests may be deterministically routable. It records an alternative explanation: workload mix changed.
3. Independent labels reveal MEA initially misclassified some ambiguous requests as explicit. MEA adds this limitation to its provisional self-model, recommends bounded calibration for independent authorisation and retains the erroneous judgment. No rubric is changed by the MEA.
4. MEA proposes a rule for exact valid workflow identifiers, fallback advisor for ambiguity. CIA tests isolated candidate on development and regression cases. Example baseline 100 model routing calls vs candidate 22; this is hypothetical, not evidence.
5. Independent held-out evaluator checks accuracy, missed activations, unauthorised execution, task quality and latency. Candidate may proceed only if predeclared gates pass with sufficient evidence.
6. Governance approves the precise candidate digest, release service canaries it, and monitoring verifies results. Failed canary rolls back. Approved learning remains scoped to the tested routing condition, version and project; no universal claim.
7. MEA receives ReleaseObserved and independent calibration result, updates epistemic records and proposes self-model revision; validation gate promotes supported revisions. Normal production work is never restarted by this learning event.

## Implementation verification report template
Record commit, environment, dependency versions, test commands and actual results; distinguish passed, failed, skipped and not run. Record trace coverage, evaluator version, dataset refs, risks, limitations and decisions requiring owner review. No repository or tests have been executed as part of this specification package.
