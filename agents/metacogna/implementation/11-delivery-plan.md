# 11 · Incremental delivery plan and coding-agent prompts

## Global instructions for every phase
Read README, applicable ADRs and preceding artifacts. Audit existing repository before edits. Preserve existing functionality and contracts unless a reviewed migration is necessary. Implement only the assigned phase; do not introduce speculative services. Use installed library APIs and pin versions. Add tests, migration notes, diagram updates, trace metadata and decision records. Report blockers, assumptions and test results. Stop at the phase exit gate; do not claim unexecuted tests passed. Keep candidate changes out of production. Parallel work must have non-overlapping ownership or agreed interface contracts.

| Phase | Dependency | Deliverable | Exit gate |
|---|---|---|---|
| P0 inventory | None | Project/agent profiles, audit, ADRs | Owner confirms scope |
| P1 foundations | P0 | Contracts, event IDs, policy, tracing | Contract and trace coverage tests |
| P2 execution | P1 | Supervisor, main, first specialist | Selective execution and recovery |
| P3 measurement | P1; P2 for live integration | Transaction and workflow evals | Baseline, labels, privacy checks |
| P4 epistemic | P1,P3 | Knowledge store, claim lifecycle | Provenance, revision and isolation |
| P5 metacognition | P2–P4 | Conditional MEA, self-model and calibration | Bounded reflection and proposals |
| P6 improvement | P5 | Sandbox CIA, independent tests | Candidate evidence and no live writes |
| P7 governance | P6; design starts P1 | Approval/release/canary/rollback | End-to-end controlled release |
| P8 scale | P7 | Tune thresholds, optional distribution | Measured benefit, no regression |

## P0 prompt — establish reality
Review repository structure, runtime, agents, model calls, workflow inputs/outputs, tracing, storage, CI and access control. Produce project/agent profiles, dependency map, explicit current-vs-proposed gap list and migration plan. Preserve ADR-001 and ADR-002; flag unresolved memory and promotion policies. Do not modify production runtime.

## P1 prompt — establish contracts and observability
Implement typed/versioned messages, authorisation validation, canonical IDs, provenance, budget and idempotency interfaces. Introduce transaction/outbox adapter, synthetic event tests and LangSmith adapters for every controlled LLM/tool path. Trace test, failure and fallback calls. Enforce redaction, coverage reconciliation and trace origin filters. Implement deny-by-default policy. Deliver mocked end-to-end message flow and CI checks.

## P2 prompt — implement deterministic execution
Implement supervisor with optional advisor, main graph with deterministic plan and conditional registry dispatch, one independently executable specialist and output adapter. Use Send/reducers and Command only when needed. Test zero activation of unrelated graphs, budget reservation, retry, resume and stable task outcomes. Preserve pinned manifests and scope. Add product change propagation only if required by project; publish proposals, not authorisation.

## P3 prompt — measure before reasoning
Implement deterministic transaction evaluators and workflow rubric, define versioned metric registry and representative evaluation dataset. Link LangSmith runs to structured feedback. Test sampling, missing data, privacy, critical failures and baseline comparisons. Establish independent reference labels; do not introduce a reflective LLM before this gate.

## P4 prompt — build epistemic memory
Implement scoped evidence records, claims, counterevidence, lifecycle transitions, optimistic concurrency, validation/promotion gates and bounded retrieval. Separate product, system and configuration domains. Treat unknowns explicitly. Test stale, contradictory, duplicated and cross-tenant knowledge. Add immutable versioned records and retention policy.

## P5 prompt — build the MEA
Implement independently authorised graph, selected diagnostic workers, deterministic evaluation, traced LLM advisor on demand, reflection record, provisional epistemic and self-model revisions. Generate structured ImprovementProposal. Add a bounded reflection path consuming results from an independently authorised calibration runner against a frozen evaluator and independent labels. MEA produces calibration recommendations only; it cannot start experiments or mint authorisation. Exclude recursive triggers. Prove that evaluator correction can revise provisional self-knowledge without changing authority or production rubric.

## P6 prompt — build the CIA
Consume authorised proposals, freeze baseline and dataset manifests, generate one bounded candidate at a time, execute isolated experiments with Send where independent, enforce security and cost budgets, compare results, and run separately governed holdout/regression gates. Store negative and inconclusive results. No production write credentials. Publish PromotionProposal with exact candidate digest and rollback. Code candidate generation only if explicit policy permits.

## P7 prompt — governed release and learning
Implement independent approval and release adapter with candidate identity verification, canary, rollback and post-release evaluation. Pin in-flight versions. Return release observations to MEA for scoped evidence promotion. Test failed approval, wrong digest, rollback, event replay and traceability from production observation to release.

## P8 prompt — tune from evidence
Evaluate cost/quality/latency and epistemic calibration by project and task stratum. Adjust sampling, concurrency, thresholds and worker deployment only through approved experiments. Suggest further service separation only if actual load supports it. Do not enable autonomous promotion without a separate decision and explicit guardrails.
