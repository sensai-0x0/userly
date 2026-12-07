# FE-03: Contextual AI and living artifacts

**Priority:** MEDIUM  
**Dependencies:** FE-02; BE-03  
**Status:** Done on `feat/2.0-frontend`. It uses backend phase 4 (`POST /impact/:step/intelligence`, `GET /impact/events`).

## Parent objective
Incrementally deliver contextual AI and living artifacts while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [x] FE-03.01 Add selection-aware composer with inspectable context. ADD: each recorded step has *Ask about this step*, scoped to that step. *What is sent* counts the neighbouring steps and artifact headers, and names what is never sent (`src/research/impact-ask.ts`).
- [x] FE-03.02 Expose supported explain, challenge, compare and refine actions. The service's tasks (explain, challenge, next step) are offered. Compare and refine are shown as not available, with the reason: there is no comparison task, and artifacts change only through reviewed revisions. They are not faked.
- [x] FE-03.03 Render real streaming events and four execution states. The request shows INACTIVE, ACTIVE, FINISHED or ERROR, and cancelling returns it to INACTIVE (ADR 0003). The service answers synchronously, and push streaming is deferred (backend phase 4), so no stream is simulated. *Recorded activity* lists real committed events mapped to steps, plus recent documentation runs.
- [x] FE-03.04 Support cancellation, retry and recovery. Cancel aborts the request. A failure gives a plain message and *Try again*, and an earlier answer stays visible, marked *Previous answer*.
- [x] FE-03.05 Reuse artifact editing and version history; show review controls. REUSE: artifacts open in the workflow-service lineage view, and revisions and reviews stay in its fixture commands view. Actions available to the caller link there. Review state and earlier-version counts show on each artifact.
- [x] FE-03.06 Test grounding, accessibility and interrupted execution. `tests/impact-ask.test.ts` checks that the offered tasks match the service and that every failure code has a message. `impact-live.spec.ts` covers a grounded answer with linked citations, cancel, an interrupted request with retry, and axe. Grounding is enforced by the service (EV-PI-02).

## Acceptance gate
Intelligence remains contextual and preserves saved work. **Met:** answers are per step, labelled untrusted, never saved and never change artifacts. Cancel and failure leave earlier answers and all records intact.

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
