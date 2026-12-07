# RF-06 — Deterministic parent graph (LangGraph.js)

| Field | Value |
| --- | --- |
| State | **ACCEPTED** on evidence (coordinator, under RD-09) |
| Branch | `feat/langgraph-runtime` from `develop` `2963db1` |
| Decision applied | RD-02 (provisional): TypeScript LangGraph.js inside the existing Node runtime. No Python service and no second backend. |
| Dependencies | `@langchain/langgraph` **1.7.7** and `@langchain/core` **1.5.2**, exact pins (Node ≥ 18, zod 4 compatible) |
| Persistence change | Additive: `graph_checkpoints` (versioned component) in the existing workflow SQLite file. Checkpoints hold execution recovery state only; domain records stay with the runner. Newer-version databases are refused. |
| Contributors | Coordinator (refactor-de). Session refactor-bd made uncommitted edits during a concurrent-session overlap and then handed back; their changes were reviewed and kept or replaced as listed below. |

## Design

`validate_activation → evaluate_policy → dispatch (runner.assess, the existing G01–G05 gate) → route_result → commit (runner.execute) | await_decision (interrupt) | hold | fail → publish (outbox)`.

- **Authority stays with the gate.** The graph never decides on its own. PASS commits through `runner.execute`, HOLD pauses with its prerequisites, and BLOCK fails with its reasons. A `WorkflowError` at commit time is a gate outcome, never a retryable failure.
- **Human decisions compose with the gate.** If a non-human actor proposes a finalisation and the gate blocks only on `HUMAN_APPROVER_REQUIRED`, the graph pauses for an independent, scoped human reviewer instead of failing. On approval the gate is re-run *as the reviewer* before anything commits, so a stale proposal is held. A decision is never an authorisation.
- **Determinism.** Routing is a pure function of validated state (`decisionFor`, `routeAfterResult`). The graph has no model edges, provider SDKs or intelligence-port imports, enforced by a boundary test.
- **Idempotency and recovery.** The thread ID derives from the activation ID, so replays return the existing run and conflicting reuse is refused. A paused run survives restart through the SQLite saver, which subclasses LangGraph's `MemorySaver` to reuse its semantics and guards. Retry re-enters from the routing decision, and the runner journal deduplicates the commit.
- **No trace leak (RD-04).** LangChain adds an environment-driven LangSmith tracer unless one is present. Each call carries a real `LangChainTracer` bound to an inert, no-op client, so the graph cannot transmit run data and `process.env` is never modified.
  - **Risk:** this relies on `@langchain/core` internals (tracers matched by name `langchain_tracer`). The exact pins and `tests/parent-graph.test.ts` › "no outbound call" are the guard. **That test must stay required for any LangChain dependency bump.**
- **Routing and fallback.** `createRoutingOrchestrator` reads the switch per activation. New runs follow it, runs already in the graph stay readable and resumable when it is off, and each activation takes exactly one route (no shadow writes). Documentation runs stay on the legacy stage executor.

## Evidence (tests written first)

| Test file | Covers |
| --- | --- |
| `tests/parent-graph.test.ts` (13) | Contract-valid state, G01–G05 parity with the legacy runner (identical project), HOLD/BLOCK, `decisionFor` unit, stale approval re-gated, deterministic path, agent proposal paused then committed by an independent human, rejection and cancellation, restart from the SQLite checkpoint with exactly one commit, recoverable retry without duplicate effects, deterministic denial not retryable, idempotent and refused activations, zero outbound calls with the environment unmodified |
| `tests/graph-routing.test.ts` (4) | Legacy fallback, graph route with parity and one write per activation, existing graph run safe after switch-off, documentation stays legacy |
| `tests/boundaries.test.ts` | The graph has no model, provider, gateway or intelligence-port import |

Root unit 269/269 and typecheck pass; `api/` 92/92; Chrome results are in the build log.

## Gate assessment

| Gate | Status |
| --- | --- |
| Repeatable routing for identical explicit inputs | Met |
| G01–G05 behaviour parity | Met (identical project to the legacy runner; the gate is the only authority) |
| Zero LLM calls in the deterministic journey | Met (no model imports; no outbound calls) |
| Checkpoint, restart, interrupt, cancel and retry with no duplicate external effects | Met |
| Fallback to legacy for new runs; existing runs safe | Met |
