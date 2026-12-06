# BE-00: Baseline and canonical data model

**Priority:** HIGH  
**Dependencies:** None  
**Status:** Not verified against v1.0 source.

## Parent objective
Incrementally deliver baseline and canonical data model while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [ ] BE-00.01 Inspect v1.0 schemas, ADRs, services, tests and SQLite; classify REUSE/EXTEND/FIX/ADD/DEFER
- [ ] BE-00.02 Reconcile project, artifact/version, evidence, decision, trace, run and relationship identities
- [ ] BE-00.03 Identify authoritative persistence and backend ownership
- [ ] BE-00.04 Document compatibility and migration constraints

## Acceptance gate
Existing data model mapped; no duplicate entities or competing authorities.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
