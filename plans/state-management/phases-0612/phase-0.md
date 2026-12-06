---
id: SM-P0
title: Baseline and discovery
stage: discovery
source_sections: [§2]
depends_on: []
status: complete
keywords: [baseline, inventory, reconcile, gap-map]
evals: [EV-SM-23]
---

# Phase 0: Baseline and discovery

## Goal

Record what actually exists and works before anything changes. Every later phase measures regressions and reuse against this baseline.

## Entry criteria

- The worktree is clean, or every uncommitted change is understood.
- [base.md](../base.md), [AGENTS.md](../../../AGENTS.md), [STATE.md](../../STATE.md), [GAPS.md](../../GAPS.md) and [CONTRACTS.md](../../../docs/CONTRACTS.md) have been read.

## Tasks

1. **Run the baseline checks** and record the observed results, including counts and failures:
   - `bun run typecheck`, `bun run test`, `bun run build`, `bun run test:browser`
   - `bun run verify` in `packages/research-engine/`
   - Strict `tsc` over `server/` and `src/workflow/`, as described in STATE.md
2. **Inventory state ownership.** List every place that holds state:
   - Authoritative state: `server/runner.ts`, `server/gate.ts`, `server/store.ts`, `server/sqlite-store.ts`, `src/workflow/*`
   - Browser drafts: `src/planning.ts`, `src/research/*` and components
   - Derived views: `src/workflow/presentation.ts`, `server/read-model.ts`, `src/workflow/propagation.ts`
3. **Inventory the AI surface.** Note what `server/assistance.ts` (`AssistanceProvider`, `localProvider`) and the `/assistance` endpoint do and don't do: no generation, no streaming and no structured documents.
4. **Inventory errors.** List every `hold`, `block`, `notFound` and `INVALID_CONTRACT` code in use, with the HTTP mapping from `server/errors.ts`.
5. **Classify each base.md requirement (§4–§17)** as one of `exists`, `partial`, `missing`, `conflicts` or `out-of-scope`, with a file reference.
6. **List mocked, duplicated and disconnected code.** For example, check whether browser drafts and runner artifacts overlap, and whether any fixture-only path presents itself as real.
7. **Read the archived eval catalogue** in `.archive/active-plan/evals/` and map existing contracts to EV-SM-01…23.

## Deliverables

- `plans/state-management/phases-0612/baseline.md`: check results, state inventory, requirement classification table and eval mapping
- Confirmed or amended rows D-1…D-7 in [README.md](README.md)

## Exit criteria

- All baseline checks have recorded results. Failures are listed, not fixed.
- Every requirement in base.md §4–§17 has a classification and a file reference.
- No production code has changed.

## Risks

- **Loading too much context.** Discover progressively and read excerpts, not whole trees.
- **Duplicating the plan.** If an existing document already covers a requirement, link to it rather than restating it.
