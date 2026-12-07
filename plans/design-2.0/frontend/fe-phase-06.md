# FE-06: Motion and interaction refinement

**Priority:** MEDIUM  
**Dependencies:** FE-01 for trace; FE-03–05 for corresponding features  
**Status:** Done on `feat/2.0-frontend`.

## Parent objective
Incrementally deliver motion and interaction refinement while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [x] FE-06.01 Reuse CSS motion tokens and feature-detect View Transitions. EXTEND: duration tokens `--motion-quick`, `--motion-base` and `--motion-settle` join `--ease-out` in `tokens.css` and replace the raw timings added in FE-00 to FE-05. Older v1.0 rules were left as they are. `withViewTransition` (`src/research/impact-motion.ts`) uses the View Transitions API only when supported and when reduced motion is off; otherwise it updates directly.
- [x] FE-06.02 Animate validated state changes, artifact versions and dependency propagation. ADD: a step settles in once (the existing `emerge` keyframes) only when its recorded state, evidence support or artifacts (including version counts) changed between two service responses (`changedSteps`). It never animates on first load or for another project. Dependency highlights fade in with `--motion-quick`.
- [x] FE-06.03 Keep pending content compact and readable. REUSE: pending steps stay one line in both traces. While a new response loads, the previous trace stays on screen instead of collapsing to a spinner.
- [x] FE-06.04 Provide reduced-motion equivalents and focus management. The global reduced-motion rule removes movement, View Transitions are skipped, and expansion and highlighting still work. After recording a measurement, focus moves to the updated outcome reading. Deep links focus their step (FE-01), and cancel and retry keep the control in place (FE-03).
- [x] FE-06.05 Test visual regression, performance and responsive interaction. `impact-motion.spec.ts` covers change marking only on validated changes, reduced motion (animation duration effectively zero, interactions intact), no horizontal overflow at 390px with every step open, and a trace switch rendering within one second. Pixel snapshots were not committed, by owner preference, so the structural checks stand in for them. The main bundle is unchanged at 376 kB, and impact code is a lazy 40 kB chunk.

## Acceptance gate
Motion communicates real changes without blocking interaction. **Met:** motion is tied to `changedSteps`, every interaction works under reduced motion, and nothing waits on an animation.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
