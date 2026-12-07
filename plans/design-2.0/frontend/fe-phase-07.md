# FE-07: Optional advanced experience

**Priority:** LOW  
**Dependencies:** Relevant FE-03–06 and BE-06 capabilities  
**Status:** Evaluated on `feat/2.0-frontend`. The two items the service already supports are built and validated, and the rest are deferred with the reason each one is blocked. None is a prerequisite for the core release.

## Parent objective
Incrementally deliver optional advanced experience while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [x] FE-07.01 Evaluate interactive knowledge graph and accessible alternative. **DEFER, by evaluation.** Knowledge already has an interactive graph with a *Map* / *Outline* alternative (U6), and every recorded step states what it builds on and feeds, with highlighting (FE-04). A second graph for the eight-step trace would duplicate both. Revisit when typed artifact relationships (`/impact/relationships`) need graph-scale exploration (BE-L02).
- [x] FE-07.02 Add conversation branching, queued/background work and proactive recommendations only when supported. **DEFER: not supported.** The service has no conversation, queued or background intelligence, or proactive recommendation capability (backend phase 7: BE-L03, BE-L07). Nothing was added, because offering these would fabricate activity.
- [x] FE-07.03 Explore advanced artifact comparisons, historical timeline and outcome visualisations.
  - **Timeline: ADD.** *Recorded activity* is a dated timeline that pages through the whole journal with the service cursor (*Show more activity*).
  - **Comparisons: REUSE.** Field-level revision comparisons exist in FE-04.
  - **Outcome visualisations: DEFER.** A chart of a few hand-entered values would mislead (FE-05.06). Revisit when analytics ingestion exists (BE-L05).
- [x] FE-07.04 Consider saved views, shared-element transitions and restrained entrance/scroll effects.
  - **Saved view: ADD.** *Open every step* is remembered in this browser as a display preference only (`src/research/impact-preferences.ts`). It fails safe when storage is unavailable.
  - **Shared-element transitions: DEFER.** View Transitions already cover state changes (FE-06).
  - **Entrance and scroll effects: not added.** They carry no information, against the motion rule.

## Acceptance gate
Optional features independently validated; no prerequisite for core release. **Met:**
- The saved view has unit tests (round trip, malformed and refused storage) and a browser test that survives a reload.
- The timeline has a live browser test that pages 12 journal entries through the cursor.
- Every core journey passes without either feature.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
