# FE-04: Change propagation experience

**Priority:** MEDIUM  
**Dependencies:** FE-02; BE-04; FE-03 for AI actions  
**Status:** Done on `feat/2.0-frontend`. It uses backend phase 5 (`/impact/relationships`, `/impact/artifacts/:id/affected` and `/changes`).

## Parent objective
Incrementally deliver change propagation experience while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [x] FE-04.01 Show affected objects and reasons. ADD: *What would a change to … affect?* on each recorded artifact lists every active artifact the change would reach, with its reason and how indirectly it is reached (`ArtifactChange`).
- [x] FE-04.02 Distinguish potential impact, unsupported and confirmed invalidation. ADD: a legend names the three. *Would be affected* is a preview. *Out of date* comes from service-reported staleness, with a note that earlier versions are kept. *Cannot be assessed* comes from unresolved inputs and loops reported by `/relationships` (`src/research/impact-propagation.ts`).
- [x] FE-04.03 Highlight actual upstream/downstream relationships on hover, focus and selection. ADD: pointing at or focusing a step marks the steps it builds on and feeds, using recorded `dependsOn` only.
- [x] FE-04.04 Preview changes and approval actions. ADD: each preview states the governance (revise at the active digest and expected revision, then independent human review, or review through a later step) and links to the workflow service. Nothing is written from this view.
- [x] FE-04.05 Preserve historical versions and accessible non-graph representation. *What changed in this revision?* lists changed field paths against the earlier version, which is kept and linked, and never shows values. Each step says in text what it builds on and what it feeds. The existing browser-side planner (`#impact/propagate`) is unchanged.

## Acceptance gate
Users understand and review changes without destructive updates. **Met:** `impact-live.spec.ts` previews the impact of an intent change, records a revision through the gate, then shows confirmed invalidation and the changed field with no value exposed. Highlighting is checked on hover and keyboard focus, and axe is clean.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
