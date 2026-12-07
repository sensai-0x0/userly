# ADR 0010 — Metadata-only trace export with separate approval (amends ADR 0006)

**Status:** **Accepted** by the project owner on 2026-12-08. It records refactor decision RD-04. Export still needs the deployment flag `USERLY_TRACE_EXPORT_APPROVED=true` and a LangSmith project; it remains off until both are set.
**Date:** 2026-12-08
**Related:** [ADR 0006](0006-model-gateway-boundary.md), [ADR 0008](0008-typescript-langgraph-orchestration.md)

## Context

ADR 0006 keeps LangSmith export off until it is approved. The master prompt wants every LLM call traced. Prompts and outputs can contain participant or sensitive project content.

## Decision

- Traces are exported **only** by `server/llm/tracing.ts`, and only when `LANGSMITH_TRACING=true` **and** `USERLY_TRACE_EXPORT_APPROVED=true`.
- Records are **metadata only**, through an explicit field allowlist: trace, run, task and attempt IDs; status; duration; usage status; failure code; route. Prompts, inputs, outputs and credentials are never exported.
- The endpoint must be https and allowlisted, with a bounded timeout. Export failures never affect a model call.
- LangChain's own environment-driven auto-tracing is suppressed in the graph (ADR 0008), so no library path bypasses this policy.
- Traces are read only by human operators and reviewers (`server/improvement/trace-access.ts`).

## Consequences

- Turning on export needs both this ADR and the deployment flag. A privacy review of the processor (retention, sub-processors, region, training terms) comes before production.

## Evidence

`tests/llm-tracing.test.ts`, `tests/parent-graph.test.ts` (no outbound call), `tests/governed-improvement.test.ts` (trace access).
