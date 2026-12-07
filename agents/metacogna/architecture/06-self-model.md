# 06 · Functional Self and bounded introspection

## Purpose
Develop a versioned operational model of the evaluator and observed agents: their assigned role, available capabilities, constraints, performance, blind spots and evidence-backed learning. This is a descriptive self-model, not a new identity, consciousness or access to private internal model reasoning. It must never become a permission source.

## Self-model schema (illustrative)
```yaml
self_model_id: mea-project-example
version: 1
agent_version: mea-v1
project_scope: project-example
role: metacognitive evaluator
policy_ref: eval-policy-v1
capabilities:
  - name: deterministic_schema_evaluation
    status: verified
    evidence_refs: [contract-test-suite-v1]
  - name: qualitative_root_cause_diagnosis
    status: provisional
    evidence_refs: []
known_limitations:
  - Missing human labels for ambiguous causal diagnoses.
  - LLM judge output is not independent ground truth.
calibration:
  rubric_version: rubric-v1
  dataset_ref: null
  sample_size: 0
  agreement: null
  uncertainty: unknown
failure_patterns: []
open_questions: []
validated_learning_refs: []
provisional_learning_refs: []
```

Record component/model/prompt versions, task types, declared versus measured capabilities, evidence-backed reliability estimates, uncertainty, failure patterns, unresolved questions, successful strategies, calibration by stratum, scope and expiry. Maintain separate models of observed agents and the MEA itself. Permissions are read-only references to actual policy; a revised self-model cannot grant rights.

## Introspection protocol
1. Select a specific episode or cohort using trigger policy and budget.
2. Describe the observed behaviour from traces, decisions, results and labels; no hidden chain-of-thought required.
3. Contrast intended outcome with actual outcome, and evaluator prediction with independent feedback when available.
4. Identify missing information, competing explanations and confounding variables.
5. Record a concise reflection with evidence refs and proposed belief/self-model changes.
6. Decide whether to abstain, seek labels, recommend independent validation or propose an experiment.
7. Append a versioned provisional delta; preserve prior version. Review against independent results before promoting.

## Evaluating the evaluator
```mermaid
flowchart TD
 A[Frozen evaluator version] --> B[Labelled calibration dataset]
 B --> C[Evaluator predictions]
 D[Independent human or objective labels] --> E[Compare and calibrate]
 C --> E
 E --> F[Self-model delta and limitations]
 F --> G[Independent validation]
 G --> H[Approved knowledge revision]
 F --> I[Candidate evaluator improvement]
 I --> J[Separate experiment and holdout]
```

Use deterministic checks as reference where possible. For semantic judgments, use independently collected expert/human labels, disagreement adjudication and separate held-out tests. Track false positives, false negatives, agreement, abstention, coverage, stability and calibration error where supported. A second LLM is an additional opinion, not ground truth. Avoid using the same model/rubric as sole judge of its own candidate. Do not let the evaluator change its rubric, labels, thresholds or holdout to improve apparent performance.

## Bounded reflection
Normal triggers exclude MEA/CIA-origin traces. A dedicated independently authorised calibration runner may inspect a frozen MEA trace cohort; the MEA cannot launch that job or authorise it; no further calibration trigger from that job. Default depth one, one active calibration per target version and scope, finite budget and cooldown. Allow later independently authorised reviews. Persist rejected self-assessments as learning. Reflection may recommend new questions or skills, not modify production identity or authority.

## Acceptance
A bad evaluator verdict corrected by independent labels updates a provisional limitation, produces a targeted calibration proposal, and does not modify the rubric or production graph. A new self-model version carries evidence and independent review. Self-assessment unsupported by evidence remains unknown.

## Reflective Self vs executable adaptation
The MEA may revise descriptive provisional knowledge and use scoped, validated memory as evidence in future diagnoses under an unchanged prompt/rubric/policy. This is epistemic adaptation, not authority to rewrite operational behaviour. A new reasoning method, skill, prompt, tool, model, or evaluator threshold is an ImprovementProposal only. Independent results can challenge a self-model even if the MEA disagrees. Preserve superseded revisions and mark unsupported capability claims unknown. The self-model is never inserted into a system instruction as executable text.
