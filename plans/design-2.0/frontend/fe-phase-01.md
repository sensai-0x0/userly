# FE-01: Contract-driven trace and fixtures

**Priority:** HIGH  
**Dependencies:** FE-00; BE-01 contract gate  
**Status:** Done on `feat/2.0-frontend`. The backend contract gate is met by `impact-1` (backend phases 1–3, merged into `develop`).

## Parent objective
Incrementally deliver contract-driven trace and fixtures while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [x] FE-01.01 Consume shared types and deterministic fixtures. REUSE: `src/workflow/impact.ts` types and `src/workflow/fixtures/impact/*.json`. ADD: `src/research/impact-client.ts`, with schema-validated route calls and a fixture loader that only exists in `test` builds or in dev with `VITE_USERLY_IMPACT_FIXTURES=true`. Production builds contain no fixture chunks (checked in `dist/`).
- [x] FE-01.02 Derive presentation states without duplicating domain authority. ADD: `src/research/impact-view.ts` only names contract states (labels, one headline tone, fold rules) and never computes readiness or support.
- [x] FE-01.03 Show dependency-aware actions and blocker explanations. ADD: each step lists its blockers ("Why it cannot move yet") and its actions, with `unavailableBecause` for each disabled one.
- [x] FE-01.04 Correct unsupported connectors using actual dependencies. ADD: a connector is solid only when the step really depends on the previous one and that step is finished and current (`connectorTo`). Each step names what it builds on from `dependsOn`.
- [x] FE-01.05 Support empty, loading, error and disconnected states. ADD: without a service, the recorded trace explains what it needs and links to Settings › Workflow service. It also has loading (`role=status`) and error (`role=alert`) states, and an empty study summary.
- [x] FE-01.06 Implement deep links and accessible trace inspection. ADD: `#impact/trace/<step>` opens and focuses that step's heading. The six dimensions are a description list with reasons, and folded steps open through `aria-expanded` buttons.

## Acceptance gate
Trace works against validated fixtures; no fabricated progress. **Met:** `tests/impact-view.test.ts` runs against the published fixtures, `tests/browser/impact-recorded.spec.ts` covers fixtures, deep links and axe, and tones never exceed the contract (a delivered change with no analytics stays *Blocked*).

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
