# FE-05: Delivery and outcome experience

**Priority:** MEDIUM  
**Dependencies:** FE-02; BE-05  
**Status:** Done on `feat/2.0-frontend`. It uses backend phases 5–6 (`/impact/delivery`, `/impact/outcomes`).

## Parent objective
Incrementally deliver delivery and outcome experience while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [x] FE-05.01 Fold delivery stepper into engineering node. EXTEND: the browser trace's separate *Engineering delivery* panel is now a *Delivery stages* list inside Engineering change. The recorded trace shows *Delivery records* inside its Delivery step.
- [x] FE-05.02 Support manual records and optional integration states. Delivery shows recorded handoffs, builds and deployments, with commits, environments, review and checks, and states that no tracker is connected. Fixture authors record outcome measurements by hand. The form is validated against `outcome-1` before sending, and operators and research projects get the service's refusal.
- [x] FE-05.03 Show baseline, target, observed outcome and uncertainty. The target comes from the reviewed experiment (metric, direction, threshold, baseline or *not recorded*). Values show with their period and source. *What limits this reading* names manual entry, a single point and each recorded limitation (`src/research/impact-outcome-view.ts`).
- [x] FE-05.04 Separate association from causation. Every reading carries *Association, not cause* and the service's claim. The form says a value is kept as association. Causal attribution is refused by the service.
- [x] FE-05.05 Connect outcomes to proposed research iterations. A missed target links to *Plan what to revisit*. A met one says to keep measuring and links to the brief.
- [x] FE-05.06 Avoid duplicate panels and misleading metrics. There is one delivery place per trace, and values appear only as recorded: no percentages, trends or charts.

## Acceptance gate
Delivery and outcomes are useful without connected trackers. **Met:** `impact-live.spec.ts` reviews an experiment through the gate, records a measurement by hand, and reads it back as a missed target and association with a link into research, with axe. `product-impact.spec.ts` checks the folded delivery stages.

Found and fixed in testing: recording a measurement did not change the project revision, so the outcome panel did not reload. It now reloads itself.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
