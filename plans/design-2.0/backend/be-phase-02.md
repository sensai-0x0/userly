# BE-02: Local persistence and core trace

**Priority:** HIGH  
**Dependencies:** BE-01  
**Status:** Not verified against v1.0 source.

## Parent objective
Incrementally deliver local persistence and core trace while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [ ] BE-02.01 Extend existing SQLite schema using additive migrations
- [ ] BE-02.02 Preserve artifact versions and provenance; enforce project isolation
- [ ] BE-02.03 Implement transactional updates and indexes
- [ ] BE-02.04 Consolidate trace read model and dependency-aware readiness
- [ ] BE-02.05 Extend existing API and test migration, restart and rollback

## Acceptance gate
Existing data preserved; trace and artifact references work locally.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
