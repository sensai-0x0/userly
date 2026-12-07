# 03 · StateGraph topology and interaction

> **Revised to [ADR 0011](../../../docs/adr/0011-advisory-runtime-supervisor.md) (accepted 2026-12-08).** Deterministic policy authorises; the Supervisor only recommends, and its recommendation re-enters policy evaluation. Dashed edges are advisory. No Supervisor is activated yet, so ambiguity and conflicts currently go straight to an independent human decision. Earlier versions of this file routed authorisation through the Supervisor; that is superseded.

```mermaid
flowchart TD
 U[Request] --> A[Deterministic policy and G01–G05 gate]
 A -->|ExecutionAuthorisation| M[Deterministic Main Graph]
 A -->|Ambiguity or conflict| H[Independent human decision]
 H -->|Decision, re-evaluated by policy| A
 A -.->|Advisory request| S[Supervisor: advisory only]
 S -.->|Recommendation as validated data| A
 M -->|Send scoped tasks| W[Selected specialists]
 W -->|Validated outcomes| M
 M -->|Exceptional intervention| A
 M -->|Domain events| P[Product change propagation]
 P -->|Revision proposals| M
 M -->|Execution telemetry| T[Trace and event pipeline]
 W --> T
 S --> T
 T -->|Authorised evaluation request| E[MEA]
 E -->|Provisional beliefs and self-model revisions| K[System knowledge]
 E -->|Improvement proposal| C[CIA]
 C -->|Candidate results| V[Independent evaluation]
 V --> G[Governance]
 G -->|Approved manifest| R[Release service]
 R -.-> M
 V -->|Calibration evidence| E
```

## Deterministic policy (authority)
Nodes: validate_request → load_policy → resolve_intent → evaluate policy and the G01–G05 gate → authorise, hold, block, or interrupt for an independent human decision. In the implemented parent graph these are `validate_activation` → `evaluate_policy` → `dispatch` (capability assessment) → `route_result`. No model calls. State: request reference, objective, scope, policy version, budget, outstanding intervention and approval references. Output: ExecutionAuthorisation or structured rejection/clarification. A human decision or a Supervisor recommendation is re-evaluated here; it never stands in for authorisation.

## Supervisor (advisory only, not activated)
A registered capability with `authority: 'propose'`, invoked only when policy asks for advice on ambiguity or a conflict. Nodes: validate advisory request → load policy context → optional advisory LLM through the model gateway → return a SupervisorRecommendation. Output: a recommendation as validated data, never an ExecutionAuthorisation; it cannot approve, commit, mint authority or override the gate, consent or approvals, and its retries are bounded. Exceptional interventions from the main graph go to policy, which may ask the Supervisor for advice or seek human approval. Activation needs a registered handler and evaluation evidence (ADR 0011).

## Main graph
Nodes: validate_authorisation → resolve registry → build bounded DAG → dispatch ready tasks → execute selected specialist → fan-in → validate and commit outcome/event → evaluate completion → dispatch next wave, recovery, policy gate (which may seek advice or a human decision) or finish. State: execution id, pinned release manifest, plan, expected task ids, task outcome refs, budget reservations, termination status. No direct LLM control-flow calls. Recheck scope at worker and integration boundaries; reserve shared budget before parallel dispatch. Treat unknown prerequisites as blocked, not successful. Handle empty ready sets explicitly (completed, blocked, or no progress).

## Specialist boundary
Use typed input/output adapter invoking only the requested registered graph. Lazy expensive dependencies; graph registration is not execution. Private working state and model history remain local. Return outcomes and proposal refs, not sibling calls. Default per-invocation persistence with unique task/execution namespaces; test checkpoint/resume behavior against installed LangGraph version. Independently invoked workers use their own durable thread identity. Same-thread concurrent persistent subgraph invocation is prohibited unless explicitly supported and tested.

## MEA
```mermaid
flowchart TD
 A[Authorised EvaluationRequest] --> B[Retrieve and redact evidence]
 B --> C[Deterministic evaluators]
 C --> D{Diagnostic threshold met?}
 D -->|No| E[Record observations]
 D -->|Yes| F[Send relevant diagnostic tasks]
 F --> G[Fan-in and verify evidence]
 G --> H{Semantic interpretation needed?}
 H -->|Yes| I[Traced LLM advisor]
 H -->|No| J[Construct epistemic findings]
 I --> J
 J --> K[Update provisional claims and self-model]
 K --> L{Testable improvement?}
 L -->|Yes| M[Publish proposal]
 L -->|No| E
 M --> N[END]
 E --> N
```
State: evaluation id, trace/label refs, selected diagnostics, baseline version, metrics, findings, claim revisions, uncertainty, self-model delta, proposal refs and budget. Diagnostic workers can target routing, context, tool selection, model output, quality gates, memory, interaction or system patterns. Only select relevant diagnostics. Dedicated reflection entry consumes independently authorised calibration results and labels; it cannot dispatch calibration jobs. Self-generated verdicts are not ground truth.

## CIA
Nodes: validate proposal and experiment authority → freeze baseline and datasets → generate bounded candidate(s) → static/security checks → Send isolated experiments → fan-in → compare → independent held-out evaluation → reject/refine within budget or propose promotion. State: proposal, experiment ids, candidate hashes, baseline manifest, datasets, result refs, risk and budget, promotion proposal. No production writes. See 07.

## LangGraph implementation rules
- State updates for internal channels; conditional edges for pure routing; Command(update=..., goto=...) for combined update/transition; do not mix unconditional edge with Command on the same route unless both intended.
- Send creates scoped graph-local worker input; use stable task ids, associative/commutative/idempotent merges for non-conflicting results, detect conflicting duplicates, verify fan-in coverage. Separate retries from result identity.
- Command.PARENT only for a true nested graph and explicitly approved intervention node; not cross-process messaging. Prefer outcome adapters.
- Human interrupt resumes via authenticated API and durable thread; side effects before interrupt must be idempotent; validate resume decision against exact proposal version.
- Cross-execution communication via durable application events (04), not a global messages channel or LangSmith trace polling as a bus.

Pseudocode (not executable):
```python
def route_ready(state):
    tasks = scheduler.ready_and_authorised(state.plan, state.outcomes)
    if not tasks:
        return 'evaluate_completion'
    return [Send('worker', {'task': task.to_wire()}) for task in tasks]

async def worker(state):
    task = WorkflowInput.model_validate(state['task'])
    authoriser.verify(task)
    graph = registry.resolve(task.workflow_id, task.workflow_version)
    outcome = await invoke_with_scoped_checkpoint(graph, task)
    validated = WorkflowOutcome.model_validate(outcome)
    return {'outcomes': {task.task_id: validated.to_wire()}}
```
Helper interfaces above are application-specific, not LangGraph APIs.
