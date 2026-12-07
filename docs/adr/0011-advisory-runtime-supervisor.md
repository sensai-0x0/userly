# ADR 0011 — Advisory-only runtime Supervisor and bounded runtime capabilities

**Status:** **Accepted** by the project owner on 2026-12-08. It records refactor decision RD-05. **Nothing is activated**: no Supervisor handler is registered, and activation still needs a handler with `authority: 'propose'` plus evaluation evidence. It supersedes only the "Not adopted: multiple runtime agents" clause of [ADR 0003](0003-execution-state-dimension.md). Follow-up still outstanding: revise `agents/metacogna/architecture/03-graphs.md` and `02-authority.md` to the advisory model.
**Date:** 2026-12-08
**Related:** [root SUPERVISOR.md](../../SUPERVISOR.md), [ADR 0008](0008-typescript-langgraph-orchestration.md), `agents/metacogna/architecture/ADR-004-reflective-self.md` (option B)

## Context

The master prompt describes a runtime Supervisor, a Metacognitive Agent and a Continuous Improvement capability. ADR 0003 rejected multiple runtime agents. `agents/metacogna/architecture/03-graphs.md` showed the Supervisor *authorising* work, which conflicts with the master prompt's advisory-only model.

## Decision

- **The Supervisor recommends; deterministic policy authorises; capabilities execute.** A Supervisor proposal is validated data that re-enters policy evaluation. It never becomes an authorised action, never overrides the G01–G05 gate, consent or approvals, and has bounded retries.
- Runtime "agents" are **registered capabilities** with typed definitions, budgets and authority (`read`, `propose` or `commit`), not autonomous loops. Only deterministic handlers commit, and model-backed proposals always need an independent human.
- The Metacognitive Agent follows ADR-004 option B: provisional observations and advisory recommendations only. Continuous Improvement may propose, never apply (RF-09).
- `03-graphs.md` and `02-authority.md` are to be revised to match.

## Consequences

- Activating a Supervisor capability needs this ADR accepted, a registered handler with `authority: 'propose'`, and evaluation evidence. Until then, ambiguity and conflicts route to an independent human decision, as they do now.

## Evidence

The current behaviour (no Supervisor; human decisions) is covered by `tests/graph-capabilities.test.ts`, `tests/governed-improvement.test.ts` and `tests/graph-review-fixes.test.ts`.
