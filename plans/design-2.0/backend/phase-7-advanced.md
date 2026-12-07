# Phase 7: Advanced capabilities (BE-L01–L10, plan only)

These items must not become prerequisites for phases 0–6. None are implemented in this programme. Each row names the module from phases 1–6 that it would extend, and what has to happen before it can start.

| ID | Capability | Extends | Blocked by |
| --- | --- | --- | --- |
| BE-L01 | Semantic retrieval | `src/workflow/impact-context.ts` (replace the fixed selection with ranked retrieval inside the same limits and redaction) | Approval of an embedding provider. Embeddings of research text are an external prompt. |
| BE-L02 | Advanced graph intelligence | `src/workflow/impact-graph.ts` (typed edges, SCC detection) | None. It can start once a use case is agreed. |
| BE-L03 | Proactive recommendations | `server/impact-intelligence.ts`, `recommend()` in `impact-derive.ts` | EV-PI-02 and EV-PI-03 must pass against a live provider, which is currently unverified. |
| BE-L04 | GitHub, Linear and Jira delivery | `src/workflow/impact-delivery.ts` (`tracker: NOT_CONNECTED`) | External writes need independent human approval and credentials (AGENTS.md). |
| BE-L05 | PostHog outcome ingestion | `server/outcome-store.ts` (add `source: analytics`) and the `outcomes` component | Credentials, consent and retention policy, and the `live` phase capture gate (G05, post-POC). |
| BE-L06 | Cohorts and attribution | `src/workflow/outcomes.ts` (`attribution`, `comparisonRef`) | L05 and controlled comparison data. |
| BE-L07 | Background investigations | `src/workflow/impact-events.ts`, the stage executor's recovery | A job queue that survives restarts, and push streaming (deferred in phase 4). |
| BE-L08 | Adaptive model routing | `server/model-provider.ts` | More than one approved provider, and EV-PI results per provider. |
| BE-L09 | Historical intelligence | `changesOf` in `impact-graph.ts`, the journal | None technically. It needs retention rules for older revisions. |
| BE-L10 | PostgreSQL, object storage, workers | `WorkflowStore`, `StageStore` and `OutcomeStore` ports (all async with memory and SQLite adapters) | Cloud deployment authorisation. |

**Status:** deferred. The plan for each item is recorded here only. No code was written for phase 7.
