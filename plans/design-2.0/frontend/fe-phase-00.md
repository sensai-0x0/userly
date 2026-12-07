# FE-00: Independent v1.0 experience improvements

**Priority:** HIGH  
**Dependencies:** None  
**Status:** Done on `feat/2.0-frontend`. Verified against the v1.0 source and the running app.

## Parent objective
Incrementally deliver independent v1.0 experience improvements while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [x] FE-00.01 Inspect existing components and capture empty/populated baseline screenshots. REUSE: inspected `ImpactTrace`, `trace.ts`, the trace styles, `motion.css` and `product-impact.spec.ts`. The empty and populated states were viewed at 1280px and 390px in the running app. Captures were not committed, by owner preference.
- [x] FE-00.02 Clarify visual hierarchy, primary action and whitespace. EXTEND: one *Up next* link carries the only primary action, and the heading line depends on state (`traceIntro`). The loop actions are now quiet.
- [x] FE-00.03 Collapse pending rows and remove repeated delivery/analytics copy. EXTEND and FIX: pending links after the next one fold to one line (`traceRows`). The delivery stages share one note (`deliveryNote`) instead of four repeated sources.
- [x] FE-00.04 Refine existing navigation and reuse shared components. REUSE: the Trace and Change propagation tabs, `Panel`, `Icon`, tokens and button classes are unchanged. No new component or route was needed.
- [x] FE-00.05 Improve keyboard focus, contrast, responsive layouts and reduced motion. EXTEND: compact rows use a real button with `aria-expanded` and `aria-controls`, and the global focus ring. Axe is clean, the 390px layout holds, and the global reduced-motion rule covers the new motion.
- [x] FE-00.06 Add essential hover, focus and expansion feedback using existing tokens. ADD: hover fill on compact rows, a rotating chevron, and `expand-in` on opening, all with existing tokens and keyframes.

## Acceptance gate
Visible improvements preserve existing routes and workflows; no new backend assumptions. **Met:** routes are unchanged, the view still reads the browser study, 359 unit tests pass, and 39 browser tests pass with 1 opt-in skip.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
