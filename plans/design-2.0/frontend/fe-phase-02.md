# FE-02: Live core trace and artifacts

**Priority:** HIGH  
**Dependencies:** FE-01; BE-02  
**Status:** Done on `feat/2.0-frontend`.

## Parent objective
Incrementally deliver live core trace and artifacts while preserving existing Userly v1.0 behaviour and data.

## Child tasks
- [x] FE-02.01 Connect existing API and project-scoped artifact references. EXTEND: with a workflow session, Product impact reads `GET /impact` for the connected project (`LiveRecordedTrace`). Step lineage loads on request from `GET /impact/:step`. Artifact IDs link to the project's artifact view.
- [x] FE-02.02 Reuse shared artifact viewer and version metadata. REUSE plus EXTEND: artifacts open in the existing workflow-service lineage viewer, which now accepts `#settings/workflow/artifacts/<id>` (`ArtifactBrowser` `initial`). Version counts come from each artifact's `history`.
- [x] FE-02.03 Handle project switching, refresh and stale requests. ADD: requests use an `AbortController`, and the view is keyed by `connectionId`, so a superseded response never renders. *Refresh* reloads, and the summary shows the revision.
- [x] FE-02.04 Verify persistence, permissions and v1.0 regressions. Verified against the real workflow server in `impact-live.spec.ts`. Server-side role and scope checks are covered by the backend tests (`impact-http.test.ts`). The full browser suite passes.
- [x] FE-02.05 Replace fixtures only where live capabilities are verified. With a session, the fixture preview is hidden and only the service's trace is shown. Without one, the disconnected state and the test-only fixtures remain.

## Acceptance gate
Core upgrade works end to end with local persistence. **Met:** a fixture project created in the browser is written through the gate, read back as a recorded trace, refreshed to a new revision, and opened in the lineage view (`tests/browser/impact-live.spec.ts`).

## Execution discipline
Inspect existing implementation first; classify each task REUSE, EXTEND, FIX, ADD or DEFER. Change only what is necessary. Reuse existing contracts, services and design tokens. Run relevant automated tests and record evidence; frontend work requires browser verification. Security, accessibility and regression checks apply throughout. Record blockers and validated knowledge before promotion. Keep persistence local; no deployment without explicit approval.
