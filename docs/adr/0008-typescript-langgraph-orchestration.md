# ADR 0008 — Deterministic orchestration with LangGraph.js in the existing runtime

**Status:** Proposed. It records refactor decision RD-02, which is implemented provisionally and reversibly in RF-06. The owner accepts or rejects it.
**Date:** 2026-12-08
**Related:** [ADR 0003](0003-execution-state-dimension.md), [ADR 0006](0006-model-gateway-boundary.md), [ADR 0007](0007-postgresql-drizzle-storage-and-etl.md) (storage), [RF-06 record](../../plans/refactor/phase-06-graph.md)

## Context

The master prompt requires a deterministic main graph and says to prefer TypeScript LangGraph inside the existing runtime unless an approved ADR establishes a need for a Python service. `agents/metacogna` and `LANGGRAPH.md` assumed Python, Pydantic and PostgreSQL. No ADR approved Python.

## Decision

- Orchestrate with **LangGraph.js** (`@langchain/langgraph` 1.7.7, `@langchain/core` 1.5.2, exact pins) inside the existing Node workflow runtime. There is no Python service and no second backend.
- The parent graph is deterministic. Routing is a pure function of validated state, it has no model edges or provider SDKs, and the existing runner and G01–G05 gate remain the only commit authority. Capabilities are registered handlers, and model use goes only through the intelligence port.
- Checkpoints are execution-recovery state in the existing workflow database (`graph_checkpoints`, versioned). They are not domain records. If ADR 0007 is accepted, a PostgreSQL checkpointer replaces this saver behind the same interface.
- LangChain's environment-driven LangSmith auto-tracing is suppressed for every graph call. Trace export follows ADR 0010.

## Consequences

- A per-run switch routes new runs to the graph or the legacy path. Existing graph runs stay resumable when it is off, and there are no shadow writes.
- **Risk:** suppressing auto-tracing relies on `@langchain/core` internals. Any LangChain upgrade must keep `tests/parent-graph.test.ts` › "no outbound call" passing.
- **Rollback:** switch the graph off for new runs. The additive table can stay.

## Evidence

`tests/parent-graph.test.ts`, `tests/graph-routing.test.ts`, `tests/graph-capabilities.test.ts`, `tests/graph-review-fixes.test.ts`, `tests/restore-rehearsal.test.ts`, boundary tests.
