# BE-01: Contracts and state semantics

**Priority:** HIGH  
**Dependencies:** BE-00  
**Status:** Not verified against v1.0 source.

## Parent objective
Incrementally deliver contracts and state semantics while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [ ] BE-01.01 Define validated shared types, API schemas and typed events
- [ ] BE-01.02 Separate INACTIVE/ACTIVE/FINISHED/ERROR from readiness, review, support, freshness and integration
- [ ] BE-01.03 Define blockers, available actions, project scope and errors
- [ ] BE-01.04 Publish deterministic fixtures for empty, partial, mature, contradictory and disconnected projects
- [ ] BE-01.05 Validate compatibility with v1.0 consumers

## Acceptance gate
Contracts and fixtures published; frontend can proceed without live services.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
