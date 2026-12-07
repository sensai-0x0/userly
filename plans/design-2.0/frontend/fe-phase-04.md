# FE-04: Change propagation experience

**Priority:** MEDIUM  
**Dependencies:** FE-02; BE-04; FE-03 for AI actions  
**Status:** Not verified against v1.0 source.

## Parent objective
Incrementally deliver change propagation experience while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [ ] FE-04.01 Show affected objects and reasons
- [ ] FE-04.02 Distinguish potential impact, unsupported and confirmed invalidation
- [ ] FE-04.03 Highlight actual upstream/downstream relationships on hover, focus and selection
- [ ] FE-04.04 Preview changes and approval actions
- [ ] FE-04.05 Preserve historical versions and accessible non-graph representation

## Acceptance gate
Users understand and review changes without destructive updates.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
