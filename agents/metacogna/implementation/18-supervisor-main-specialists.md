# 18 · Supervisor, main graph and specialist implementation work package

Prerequisite: P0 inventory, P1 contracts, policy and tracing. This supplements architecture/02–04, not a replacement for existing project code.

## Interfaces and invariants
- Supervisor authorisation binds principal, tenant, project, objective, permitted workflow IDs/versions, operation types, artifact scope, integration rights, budgets, expiry, policy version and approval references. Sign or reference a trusted server-side record; never trust model-generated rights.
- Main state holds plan, task identities, pinned versions, resource reservations, outcome refs and terminal status. No global LLM history. The registry resolves authorised factories only. Recheck authorisation immediately before work and side effects.
- Specialist input includes task ID, invocation ID, version-pinned refs, operation, objective and authority reference. Output includes task ID, status, evidence/artifact refs, validation status and optional proposed next actions. Private state stays private. Validate output identity against dispatched task.

## Execution path
```mermaid
flowchart TD
 A[Validate request] --> B{Ambiguous?}
 B -->|Yes| C[Traced advisory LLM]
 B -->|No| D[Policy checks]
 C --> D
 D -->|Permitted| E[Build DAG and reserve budget]
 D -->|Not permitted| X[Blocked or approval]
 E --> F[Ready task selection]
 F -->|Tasks| G[Send scoped inputs]
 G --> H[Invoke selected graph]
 H --> I[Reducer and fan-in]
 I --> J[Validate and persist]
 J --> K{Completion?}
 K -->|Ready tasks| F
 K -->|Exceptional| D
 K -->|Terminal| L[Return outcome]
 F -->|None| K
```
Use conditional edges for pure routing. Use Command for atomic graph-state update plus routing, not for external transaction atomicity. Use Send only for independent ready tasks; prevent dispatch when budgets or required prerequisites fail. With no ready tasks detect terminal, blocked, or cycle/no-progress. Retry idempotently; distinguish attempts from logical task identity. Use bounded rounds. Checkpoint/resume behavior must be tested against pinned library version. Reject unexpected worker results. Publish domain events only with durable outcome commit. External side effects require independent idempotency/reconciliation.

## Coding-agent instruction
Implement contracts first, then fake registry and one specialist, then actual integration. Demonstrate two authorised independent tasks in a wave and a dependent third task in the next wave. Demonstrate zero execution of unselected nodes; no LLM for explicit valid routing; blocked scope expansion; recovery after interruption; stable outcomes after replay. Test partial failure and stale authorisation. Trace all controlled LLM calls via existing tracing adapter. Deliver source changes, diagrams, migration notes and actual test results. Stop at gate.
