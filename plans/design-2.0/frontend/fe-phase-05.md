# FE-05: Delivery and outcome experience

**Priority:** MEDIUM  
**Dependencies:** FE-02; BE-05  
**Status:** Not verified against v1.0 source.

## Parent objective
Incrementally deliver delivery and outcome experience while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [ ] FE-05.01 Fold delivery stepper into engineering node
- [ ] FE-05.02 Support manual records and optional integration states
- [ ] FE-05.03 Show baseline, target, observed outcome and uncertainty
- [ ] FE-05.04 Separate association from causation
- [ ] FE-05.05 Connect outcomes to proposed research iterations
- [ ] FE-05.06 Avoid duplicate panels and misleading metrics

## Acceptance gate
Delivery and outcomes are useful without connected trackers.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
