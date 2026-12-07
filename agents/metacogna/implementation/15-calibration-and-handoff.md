# 15 — Independent calibration and continuous improvement handoff

## Separation of authority
MEA can recommend calibration, but cannot initiate it. A policy owner or separately delegated authoriser evaluates the recommendation. The initial conservative implementation uses an explicit human approval. The calibration runner has read-only access to frozen evaluator configuration, permitted fixtures and independent labels, and no production mutation credentials. CIA experimentation requires its own grant. Neither approval for calibration nor an improvement proposal authorises a production release.

```mermaid
sequenceDiagram
 participant M as MEA
 participant Q as Advisory repository
 participant A as Independent authority
 participant R as Calibration runner
 participant C as CIA
 M->>Q: CalibrationRecommendation / ImprovementProposal
 Q-->>A: Pending recommendation
 A->>A: Validate scope, risk, budget, independence
 alt Approved calibration
 A->>R: CalibrationAuthorisation
 R->>Q: CalibrationResult
 Q-->>M: Feedback available for authorised reflection
 else Approved experiment
 A->>C: ExperimentAuthorisation
 C->>Q: ExperimentResult / PromotionProposal
 else Rejected or expired
 A->>Q: Decision record
 end
```

## Records and lifecycle
- CalibrationRecommendation: recommendation_id, issuer, target manifest digest, question, observed weakness, refs, independent label requirements, proposed cohort, metrics, estimated cost, priority, expiry. No authority fields supplied by MEA beyond its original reflection reference.
- ApprovalDecision: decision_id, exact recommendation digest, approver identity, policy, allowed action, constraints, reason, expiry. Must be signed/authenticated through trusted service.
- CalibrationAuthorisation / ExperimentAuthorisation: independently issued grant ID, principal, exact target, project, allowed dataset, operations, max calls/cost/wall time, expiry, policy version, approval ref. Verify on dispatch and protected access.
- CalibrationResult: frozen target, authorisation, dataset/rubric version, reference label provenance, predictions and disagreement refs, counts, abstention, agreement, errors by cohort, uncertainty, limitations, trace refs. Results are evidence, not self-certification.
- ImprovementProposal: observed issue, competing causes, baseline, one testable delta, success/non-inferiority gates, risks, rollback, evidence and relevant self-model version; advisory only.

Recommendation status: `PENDING_REVIEW -> APPROVED | REJECTED | EXPIRED | WITHDRAWN`. Approved recommendation still needs a valid execution grant; jobs use their own lifecycle. Deduplicate by target, version, question and evidence cohort; evidence updates produce a versioned recommendation. No runnable job exists until the independent authoriser issues a grant. Replay of an approval uses idempotency key; expired or revoked grants rejected. Pending proposals never automatically schedule anything.

## Calibration protocol
Freeze target evaluator, model, prompt, rubric and thresholds. Select representative labelled cases with independent labels; separate calibration from development and promotion holdout. Include true failures, correct outputs, ambiguous cases, counterexamples and abstentions. Check labels for leakage and adjudicate disagreements. Compare confusion matrix, false positive/negative rates, coverage, abstention, agreement and calibration error only when meaningful probabilities exist. Report per-cohort counts and uncertainty; insufficient evidence returns inconclusive. A second LLM is not sufficient ground truth by itself. Independent reviewer owns labels and acceptance criteria. MEA receives summary and permitted refs; it may propose a provisional self-model revision or improvement, not alter rubric.

## CIA incremental experiments
After separate grant, change one small component at a time, pin baseline and fixtures, run reproducible paired evaluations and independent held-out checks. Record failures/inconclusive outcomes. Candidate generation cannot see held-out answers, live production credentials or customer side effects. A successful experiment yields a PromotionProposal, never deployment. Human promotion default remains pending project ratification. Changes to MEA itself follow the same path; MEA cannot judge its own candidate as sole authority. A release creates a new target version; monitor and support rollback. Learn from independently verified results under an authorised reflection, with no recursive job chain.

## LangSmith linkage
Link source trace -> reflection run -> recommendation -> approval -> calibration/experiment trace -> independent label/feedback -> outcome -> self-model revision. Persist IDs and digests in application repositories. Use separate projects/origin labels and prevent reflective/calibration traces from matching production auto-evaluation filters. All controlled LLM calls, including judges and candidate variants, use approved instrumented adapters. Opaque remote internals are recorded as coverage gaps, not guessed.
