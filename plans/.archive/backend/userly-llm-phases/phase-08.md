# Phase 08 — API and event streaming

**Parent:** BE-08 | **Dependencies:** 07 | **Status:** VERIFIED ON SYNTHETIC FIXTURES | **Priority:** P0 unless explicitly optional

**Ownership / locations:** `server/llm-http.ts`, `server/llm-stream.ts` and the existing workflow HTTP and SQLite stores.

## Child tasks

- [x] **BE-08.01 — Implement or reconcile authenticated run endpoints.** Acceptance: Contract and permission tests pass.
- [x] **BE-08.02 — Implement SSE or existing equivalent.** Acceptance: Ordered events, reconnect and final status recovery.
- [x] **BE-08.03 — Expose cancellation, recovery, instructions and refinement.** Acceptance: Idempotent operations and typed errors.
- [x] **BE-08.04 — Expose capabilities, usage and restricted diagnostics.** Acceptance: No secret disclosure or unauthorised configuration changes.
- [x] **BE-08.05 — Publish executable API examples and fixtures.** Acceptance: Independent client can complete full research journey.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Verified behavior and handover

- FR-07 and FR-08 use the existing authenticated start, status, cancellation, retry and refinement commands. The run event stream uses `llm-event-1` and replays durable events after the supplied `Last-Event-ID`. Document and terminal events commit alongside the validated revision and run outcome. Provisional text is delivered only on an open connection. A client can recover older runs with the status endpoint.
- FR-09, FR-10, FR-12 and FR-13 use project-scoped instruction, capability and usage routes. A fixture author can queue corrections with idempotency. Collaborators can read streams in scope. Scoped operators can read metadata-only diagnostics.
- The [fixture client](../../../scripts/llm-fixture-journey.ts) creates a synthetic project, supplies missing context and validates the terminal event and saved revision for all six documentation stages. It exercises the workflow API without participating in production research gates.
- The external research API retains its separate ownership and OpenAPI surface. A scoped originating-job grant for synthesis and evaluation, and policy for live transfers of approved content, remain open for the later governance and release work.

## Verification

Node 24.7 passed 153 root tests, including authenticated stream replay after reopening SQLite, instruction replay, scope checks, cancellation and the independent client. Strict backend TypeScript, production build, archive checks and schema export passed. The research API passed 87 tests and matched its 33 OpenAPI paths. The real workflow process booted on alternate loopback port 4376 and served all six fixture stages. Chrome reported 28 passed and an opt-in audit capture skipped. `test_workspace_06` timed out in the full run and passed on an isolated rerun.
