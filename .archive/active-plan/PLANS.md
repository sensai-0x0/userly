# Execution plans

The canonical DAG is `spec/manifest.json` / `spec/dependency-graph.json`; `spec/build-order.md` is its implementation-wave view. The phase sequence in `spec/phase-map.md` is research readiness, not a serial engineering schedule. G02 and G03 may overlap G01. G05 is post-POC.

For a multi-file slice, write a concise plan in `harness/build-log.md` before coding (or use the active task plan and persist its result). Include objective, scope/IDs, prerequisite implementation evidence, target paths/owners, tests, risks/approval and exit criteria. Do not copy the full DAG. Select dependencies by actual implementation plus relevant passing tests; governance entries already exist, but runtime entries are initially specifications. Do not treat planned work as completed.

For each slice: inspect → select dependency-ready work → implement contracts/tests → verify → record evidence → identify next slice. If parallel, one owner per file and serial integration at shared contracts. Use local fixtures until an authorised real project is available. No mandatory approval for reversible local coding. Escalate only `SUPERVISOR.md` boundaries.

If work stalls, record exact blocker, safe fallback and next action; do not repeat the same failed gate without changed inputs. For changed goals, commits or evidence, use `REFRESH`/`STALE` and re-evaluate affected checkpoints. Keep the original evidence history.

## Eval-driven workflow (v0.4)
Use [the evaluation guide](evals/README.md) for discovery and [the eval loop](evals/loop.md) for bounded repair. Validate the catalog before implementation, run selected case tests, and record actual outcomes. For work on the React app, select the WORKSPACE suite to verify the production build in a browser. Keep the app suite independent from G00–G05 research runtime evaluations.

## Implementation rules

Load the [rules index](.agents/rules/INDEX.md) and progressive discovery before choosing a slice. Record the relevant rule and evaluation IDs in the build log. Load the remaining rules when their triggers match the work.

| Rule | When to apply it |
| --- | --- |
| [01 Progressive discovery](.agents/rules/01-progressive-discovery.md) | Every slice. Use manifest and evaluation metadata to find the relevant contracts and preserve unknowns. |
| [02 Eval integrity](.agents/rules/02-eval-integrity.md) | Test, evaluation, repair and review. Protect acceptance criteria and verify results through the actual entry points. |
| [03 Evidence privacy](.agents/rules/03-evidence-privacy.md) | Repository or evidence work. Preserve consent, isolation, provenance and redaction. |
| [04 Gates and approval](.agents/rules/04-gates-and-approval.md) | Phase execution, finalisation, external writes, publication and live capture. Use the shared runtime policy and scoped human approval. |
| [05 Bounded repair](.agents/rules/05-bounded-repair.md) | Implementation, repair and evaluation. Follow the limits and stopping conditions in the eval loop. |
| [06 Handoff and learning](.agents/rules/06-handoff-and-learning.md) | Handoffs, refresh, parallel work and learning. Carry forward verified evidence and request human review for rule promotion. |

## Sensai research engine

The [Sensai research engine](../../packages/research-engine/README.md) defines its decision-critical intake, method catalogue, sampling, and evidence validation. Reuse its typed contracts and deterministic code in the root workbench. The [methodology](../../packages/research-engine/docs/RESEARCH-METHODOLOGY.md), [architecture](../../packages/research-engine/docs/ARCHITECTURE.md), and [memory model](../../packages/research-engine/docs/MEMORY.md) inform the app reference.

Keep core rules, research and approval decisions, and package instructions scoped to their authoritative sources. Verify the React workflows with the WORKSPACE suite. Verify the engine against the frozen fixtures with `bun run verify` in `packages/research-engine/`. Independent review and authenticated human approvals remain required for consequential workflow actions.
