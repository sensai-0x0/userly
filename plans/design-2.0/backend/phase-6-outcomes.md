# Phase 6: Outcome foundation and intelligence evaluation (BE-M11, M12)

## Deliverables

- M11: outcome measurements stored in their own additive table (`outcome-1`), outside the `workflow-3` project body. Each measurement names a metric, a value, a period, a source and an attribution (`association` unless a controlled comparison is recorded), and states its limitations. Baselines and targets are taken from the reviewed `pmf_experiment.measure`. Writes are fixture-only and come from authors. Reads are scoped.
- The outcome node moves past UNKNOWN only when measurements exist. Analytics integration remains DISCONNECTED.
- M12: eval cases EV-PI-01 onward in `evals/product-impact/`, covering grounding, context relevance, reliability and recovery. Each is tied to an executed test, as EV-SM is.

## Acceptance

Measurements never claim causation unless a controlled comparison is recorded, and the eval catalog test passes.

## Outcome

**Status:** done.

- **Modules:** `src/workflow/outcomes.ts` (contract and view), `server/outcome-store.ts` (memory and SQLite adapters, component `outcomes`), `server/outcomes.ts` (service), the routes in `server/impact-http.ts`, and the wiring in `server/start.ts`.
- **Target:** the reviewed `pmf_experiment.measure`. Without one, the status is `NO_TARGET`.
- **Causal claims:** a controlled comparison must name an active, reviewed `pmf_readout` or `usability_readout` in the same project (`COMPARISON_NOT_FOUND` otherwise).
- **Outcome step with measurements:** it can finish. Integration becomes `DEGRADED` (manual entry, no analytics), and evidence support follows MET (SUPPORTED) or NOT_MET (CONTRADICTORY), with the association claim as the reason.
- **Evals:** `evals/product-impact/` EV-PI-01…08 cover grounding, context relevance, reliability, recovery and isolation. `tests/impact-eval-catalog.test.ts` checks that each named test title exists exactly and that each contract matches the catalog.
- **Not done:** measurements are not journalled in the research journal, because they live outside the project body like documentation runs. Analytics ingestion is BE-L05.
