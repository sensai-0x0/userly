# FE-02: Live core trace and artifacts

**Priority:** HIGH  
**Dependencies:** FE-01; BE-02  
**Status:** Not verified against v1.0 source.

## Parent objective
Incrementally deliver live core trace and artifacts while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [ ] FE-02.01 Connect existing API and project-scoped artifact references
- [ ] FE-02.02 Reuse shared artifact viewer and version metadata
- [ ] FE-02.03 Handle project switching, refresh and stale requests
- [ ] FE-02.04 Verify persistence, permissions and v1.0 regressions
- [ ] FE-02.05 Replace fixtures only where live capabilities are verified

## Acceptance gate
Core upgrade works end to end with local persistence.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
