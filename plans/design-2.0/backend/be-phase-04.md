# BE-04: Change propagation

**Priority:** MEDIUM  
**Dependencies:** BE-03  
**Status:** Not verified against v1.0 source.

## Parent objective
Incrementally deliver change propagation while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [ ] BE-04.01 Detect material version changes
- [ ] BE-04.02 Traverse actual dependent objects
- [ ] BE-04.03 Distinguish potential impact from confirmed invalidation
- [ ] BE-04.04 Explain affected objects and propose remediation
- [ ] BE-04.05 Apply approved changes as new versions; preserve history
- [ ] BE-04.06 Test cycles, unrelated objects and concurrent updates

## Acceptance gate
Reviewable propagation never silently overwrites knowledge.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
