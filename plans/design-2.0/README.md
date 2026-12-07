# Userly v1.1 — Product Impact incremental upgrade

This is an update to v1.0, not a rewrite. Preserve routes, contracts, data and validated functionality. Priorities: HIGH foundational/core; MEDIUM dependent value; LOW optional. Phase numbers indicate dependency order within each workstream, not calendar estimates.

## Execution
Start BE-00 and FE-00 in parallel. BE-01 publishes the shared contract gate; FE-01 uses validated mocks while BE-02 proceeds. FE-02 integrates live core services. BE-03 and BE-05 can proceed independently after BE-02; BE-04 requires BE-03. Frontend medium phases follow corresponding backend gates; motion work can proceed incrementally as each feature stabilises. Optional work must not block core release.

## Phase index

### Backend

| Phase | Priority | Objective | Dependencies |
|---|---|---|---|
| [BE-00](backend/be-phase-00.md) | HIGH | Baseline and canonical data model | None |
| [BE-01](backend/be-phase-01.md) | HIGH | Contracts and state semantics | BE-00 |
| [BE-02](backend/be-phase-02.md) | HIGH | Local persistence and core trace | BE-01 |
| [BE-03](backend/be-phase-03.md) | MEDIUM | Evidence relationships and contextual intelligence | BE-02 |
| [BE-04](backend/be-phase-04.md) | MEDIUM | Change propagation | BE-03 |
| [BE-05](backend/be-phase-05.md) | MEDIUM | Engineering delivery and outcomes | BE-02; intelligence enhancement requires BE-03 |
| [BE-06](backend/be-phase-06.md) | LOW | Optional intelligence and integrations | BE-03–05 as applicable |

### Frontend

| Phase | Priority | Objective | Dependencies |
|---|---|---|---|
| [FE-00](frontend/fe-phase-00.md) | HIGH | Independent v1.0 experience improvements | None |
| [FE-01](frontend/fe-phase-01.md) | HIGH | Contract-driven trace and fixtures | FE-00; BE-01 contract gate |
| [FE-02](frontend/fe-phase-02.md) | HIGH | Live core trace and artifacts | FE-01; BE-02 |
| [FE-03](frontend/fe-phase-03.md) | MEDIUM | Contextual AI and living artifacts | FE-02; BE-03 |
| [FE-04](frontend/fe-phase-04.md) | MEDIUM | Change propagation experience | FE-02; BE-04; FE-03 for AI actions |
| [FE-05](frontend/fe-phase-05.md) | MEDIUM | Delivery and outcome experience | FE-02; BE-05 |
| [FE-06](frontend/fe-phase-06.md) | MEDIUM | Motion and interaction refinement | FE-01 for trace; FE-03–05 for corresponding features |
| [FE-07](frontend/fe-phase-07.md) | LOW | Optional advanced experience | Relevant FE-03–06 and BE-06 capabilities |

## Shared release gate
Verify v1.0 regression suite, migration and restore, project isolation, contract compatibility, browser journeys, keyboard and reduced motion, evidence integrity, failure recovery and performance. Supervisor records evidence and unresolved limitations. Inspect → Implement → Test → Evaluate → Refine → Validate → Promote knowledge. No cloud deployment.

## Planning assumptions
Based on the supplied v1.0 review and prior roadmap, not a source audit. Proposed entities and states must be reconciled with existing definitions; do not create duplicate tables or services.
