# BE-03: Evidence relationships and contextual intelligence

**Priority:** MEDIUM  
**Dependencies:** BE-02  
**Status:** Not verified against v1.0 source.

## Parent objective
Incrementally deliver evidence relationships and contextual intelligence while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [ ] BE-03.01 Implement typed dependency traversal and cycle handling
- [ ] BE-03.02 Assess support, contradictions and gaps without conflating association and causation
- [ ] BE-03.03 Assemble authorised project and artifact context
- [ ] BE-03.04 Reuse LLM gateway for structured tasks
- [ ] BE-03.05 Validate outputs, stream observable events, cancel and recover
- [ ] BE-03.06 Require review for substantive changes; test grounding and isolation

## Acceptance gate
Contextual intelligence works with evidence and preserves governance.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
