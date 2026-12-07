# 04 · Interaction and durable communication protocol

## Contract envelope
Every durable message carries message_id, message_type, schema_version, source principal/component, target or subscription, tenant_id/project_id or explicit system scope, execution_id, correlation_id, causation_id, trace reference (when available), created_at, idempotency_key, provenance, classification and typed payload. Verify producer identity at ingress; do not trust identity fields in model output. Cross-scope messages require policy. Use Pydantic discriminated unions or per-type validators; unknown versions go to quarantine, not execution.

| Type | Producer → consumer | Semantics / payload minimum |
|---|---|---|
| ExecutionRequest | API → Supervisor | objective, inputs, requested scope |
| ExecutionAuthorisation | Supervisor → Main | allowed workflows/operations, budget, expiry, policy |
| WorkflowInput | Main → specialist | task id, objective, versioned refs, authority |
| WorkflowOutcome | specialist → Main | status, validated artifacts/evidence, proposed actions |
| InterventionRequest | Main → Supervisor | reason, scope delta, evidence refs |
| ProductEvent | outcome publisher → propagation | fact, entity/version, evidence refs |
| ExecutionObservation | runtime → eval pipeline | node/agent/version, metrics, status, trace refs |
| EvaluationRequest | policy → MEA | scoped traces, diagnostic types, authority |
| EvaluationResult | evaluator → MEA/store | rubric/version, scores, coverage, unknowns, labels |
| ReflectionRecord | MEA → system store | observation, interpretation, alternatives, evidence |
| EpistemicClaimProposed | MEA → knowledge validation | claim, scope, evidence, uncertainty, prior version |
| SelfModelRevisionProposed | MEA → independent knowledge validation | capability delta, label evidence, limitations |
| CalibrationRecommendation | MEA → independent authority | frozen target, question, label needs; advisory only |
| CalibrationAuthorisation | Independent authority → calibration runner | exact scope, budget, expiry |
| CalibrationResult | Independent runner → evidence repository | frozen target, independent labels, metrics |
| ImprovementProposal | MEA → CIA inbox | hypothesis, baseline, target, experiment requirements |
| ExperimentResult | CIA → independent evaluator | candidate digest, dataset versions, results |
| PromotionProposal | CIA → governance | exact version, gates, risk, rollback |
| ReleaseDecision | governance → release service | decision, approved digest, approver, constraints |
| ReleaseObserved | monitoring → MEA | release, measurements, counterevidence |

## Delivery
Use graph-local mechanisms during a single invocation; independent executions use durable messages. For business outcomes and related events, commit both in one PostgreSQL transaction. A dispatcher claims work with a lease; consumer validates and deduplicates using unique (consumer_id, message_id) or logical idempotency key. Store durable work requests before acknowledgement; persist final result separately. Recover expired leases, bound retries, record dead letters, require controlled replay. Use stable side-effect keys across retries; external tools need idempotency keys or reconciliation. Do not promise exactly-once delivery. Avoid flooding outbox with every raw trace; aggregate telemetry summaries and retain critical observations durably.

## Feedback is not authorisation
Product evidence can create a version-specific revision request; supervisor/main authorise against user scope. System evidence can create evaluation requests under a separate internal policy, never customer work. Improvement proposals are queued and gated before experimentation. Keep evaluation and experiment event origin separate from production, route self-calibration only through explicit policies (02). Use hop/round limit, correlation lineage, material-change checks and deduplication to prevent loops.

## Streaming and human interaction
Frontend consumes status events via an adapter (SSE/WebSocket if appropriate). Stream progress, not private chain-of-thought or sensitive traces. Human feedback becomes an authenticated, provenance-bearing label or decision. Approval requires exact proposal version/digest; enforce role and expiry. Capture corrections independently of sentiment, support reason codes, allow abstention. Do not convert a user correction automatically into global truth.
