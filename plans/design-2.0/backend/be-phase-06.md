# BE-06: Optional intelligence and integrations

**Priority:** LOW  
**Dependencies:** BE-03–05 as applicable  
**Status:** Not verified against v1.0 source.

## Parent objective
Incrementally deliver optional intelligence and integrations while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [ ] BE-06.01 Evaluate semantic retrieval and advanced graph analysis
- [ ] BE-06.02 Add optional GitHub, Linear, Jira and PostHog integrations
- [ ] BE-06.03 Evaluate proactive recommendations, background investigations and adaptive routing
- [ ] BE-06.04 Support historical comparisons
- [ ] BE-06.05 Document PostgreSQL/object storage migration; do not deploy without approval

## Acceptance gate
Each optional capability justified by evidence and independently gated.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
