# FE-01: Contract-driven trace and fixtures

**Priority:** HIGH  
**Dependencies:** FE-00; BE-01 contract gate  
**Status:** Not verified against v1.0 source.

## Parent objective
Incrementally deliver contract-driven trace and fixtures while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [ ] FE-01.01 Consume shared types and deterministic fixtures
- [ ] FE-01.02 Derive presentation states without duplicating domain authority
- [ ] FE-01.03 Show dependency-aware actions and blocker explanations
- [ ] FE-01.04 Correct unsupported connectors using actual dependencies
- [ ] FE-01.05 Support empty, loading, error and disconnected states
- [ ] FE-01.06 Implement deep links and accessible trace inspection

## Acceptance gate
Trace works against validated fixtures; no fabricated progress.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
