# ADR-004 — Reflective Self (Option B)

Status: Accepted by project owner, 2026-12-07. Applies to this framework; adopters must explicitly bind it to their runtime policies. Supersedes any earlier proposed MEA authority to initiate its own calibration or experiments.

## Context and decision
The MEA observes authorised agent systems, evaluates their execution, develops a provisional epistemic model of the system and a functional model of its own measured performance. It is allowed to reflect, contradict prior beliefs, abstain, recommend independent calibration and propose improvements to observed agents or itself. It may update its own provisional knowledge without requiring a human review for each append, subject to schema, evidence, scope, budget and concurrency validation. This does not make the knowledge authoritative.

## Boundaries
- Allow: read approved trace slices, deterministic scoring, bounded LLM diagnosis, write provisional observations/claims/self-model revisions, publish advisory recommendations, consume independently produced feedback within a separately authorised reflection.
- Deny: mint authorisation, enqueue runnable calibration or experiments, call the CIA executor, change prompts/models/rubrics/tools/permissions, alter evidence or labels, certify own reliability, approve promotion, deploy, modify customer artifacts, or override supervisor.
- Independent validation may promote epistemic records according to owner-approved policy. An approved claim does not grant an operational permission.
- The CIA remains a separate role. Its experimentation categories and production release authority are independent decisions; the MEA cannot infer them from this ADR.

## Alternatives
A (observation only) cannot maintain sufficiently useful provisional interpretation. C (adaptive Self) gives more initiative over calibration and operational learning than selected. D (progressive autonomy) is not authorised. B preserves learning and separation of duties.

## Consequences
Add typed recommendation records, an independent authority gate, separate worker credentials, independent calibration evidence and negative tests. The agent can learn incrementally with unchanged runtime logic. It may have slower improvement throughput when approval is pending; batch/deduplicate recommendations instead of bypassing authority. A functional self-model is a description, not a claim of consciousness.

## Verification
A reflection can revise a provisional belief and emit a recommendation; an attempt to submit a calibration job directly is rejected with no side effects. A separately approved job may evaluate a frozen MEA version; results can be used by later authorised reflection. See tests RS-01–RS-20 in implementation/16.
