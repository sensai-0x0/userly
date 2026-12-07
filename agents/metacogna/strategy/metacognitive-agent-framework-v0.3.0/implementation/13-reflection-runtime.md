# 13 — Reflective Self runtime specification

## Entry points
Expose `reflect_execution`, `reflect_cohort` and `reflect_independent_feedback` through one typed evaluation intake. Each requires an existing evaluation authorisation issued independently of MEA. All entry points use the same policy gate, but distinct objective and evidence selectors. No public `start_calibration` or `start_experiment` on MEA. No trigger from its own trace origin. An external scheduler may request a later reflection according to approved policy.

## State and routing
```mermaid
flowchart TD
 A[Authorised reflection] --> B[Validate scope and reserve budget]
 B --> C[Retrieve redacted evidence and prior belief versions]
 C --> D[Deterministic observations]
 D --> E{Relevant diagnostic tasks?}
 E -->|Yes| F[Send scoped diagnostics]
 F --> G[Fan-in and verify coverage]
 E -->|No| G
 G --> H{Semantic judgment needed and allowed?}
 H -->|Yes| I[Traced structured reflection]
 H -->|No| J[Build provisional delta]
 I --> J
 J --> K[Validate evidence and expected versions]
 K --> L{Valid and meaningful?}
 L -->|Yes| M[Commit provisional records and advisory outbox]
 L -->|No| N[Record abstention or conflict]
 M --> O[END]
 N --> O
```

State channels: reflection_id, project_id, authorisation_ref, target manifest, origin, evidence_refs, prior_version_refs, expected_task_ids, diagnostic_results (ID-keyed reducer), budget, coverage, provisional_delta, recommendations, outcome. Private model messages are transient, redacted and never a cross-graph contract. Do not persist hidden reasoning; concise evidence-linked interpretations suffice.

## Node contracts
| Node | Input | Output / invariant |
|---|---|---|
| validate | Request, trusted policy | Verified scope or terminal denied; no LLM |
| retrieve | Verified scope, frozen versions | Allowed refs and missing coverage; no cross-tenant queries |
| measure | Evidence | Typed observations; unknown if incomplete |
| select | Observations, policy | Eligible diagnostic IDs only |
| diagnose | One Send payload | Independent result with unique stable ID; no business writes |
| fan_in | Expected IDs, results | Complete or explicitly partial coverage |
| reflect | Compact evidence, prior claims | Structured interpretations, counterevidence and limitations; trace all calls |
| validate_delta | Candidate records | Reference integrity, status, scope, materiality, budget and version checks |
| commit | Valid provisional delta | Atomic records/outbox; optimistic concurrency |

Use conditional edges for pure routing and Command for state+destination (no simultaneous static edge from Command-routing node). Use Send only for independently scoped diagnostic tasks. Empty fan-out routes to coverage validation; no phantom worker. Reducer accepts exact duplicate result and rejects conflicting immutable task ID; retry attempts are separately identified. If required diagnostics missing, mark incomplete, not pass. Reserve budgets before fan-out, release unused capacity; cap graph rounds, calls, wall time and cost. A CAS conflict returns re-evaluation needed or bounded refresh under existing authority; no last-write-wins.

## Pseudocode (not a runnable graph)
```python
async def reflect(request, principal):
    grant = authority.verify_existing(request.authorisation_ref, principal,
                                      operation='reflect')
    snapshot = await evidence.read_scoped(request.refs, grant)
    measurements = deterministic_evaluate(snapshot)
    # The graph may fan out diagnostics and invoke a traced LLM advisor.
    candidate = await reflection_graph.ainvoke(build_state(grant, measurements))
    delta = validate_provisional_delta(candidate, snapshot, grant)
    return await repository.commit_once(delta, request.idempotency_key)
```
In implementation, compile graph nodes explicitly, attach checkpointer, pass runtime configuration and test async worker cancellation and resume. Repository checks authorisation again at write boundary; persistence and outbox share transaction. No model output becomes a policy or callable destination.

## Starting policy (illustrative, not approved limits)
```yaml
self_authority: reflective_b
max_reflection_rounds: 2
max_parallel_diagnostics: 4
max_calibration_depth: 1
allow_provisional_writes: true
allow_advisory_recommendations: true
allow_direct_calibration_dispatch: false
allow_direct_experiment_dispatch: false
allow_operational_configuration_write: false
```
Project owner must set actual budgets, cadence, permissible evidence and metrics. Self-origin traces excluded from normal subscriptions even on retry/replay. Evidence from explicit independent calibration may be consumed without recursively scheduling calibration.
