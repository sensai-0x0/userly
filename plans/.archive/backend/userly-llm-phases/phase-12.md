# Phase 12 — Backend release and handover

**Parent:** BE-12 | **Dependencies:** 11 | **Status:** COMPLETE FOR THE APPROVED LOCAL HANDOVER | **Priority:** P0 unless explicitly optional

**Ownership / locations:** Workflow operations, integration contracts and owner-approved promotion.

## Child tasks

- [x] **BE-12.01 — Verify secret injection and readiness for the approved local handover.** Both processes passed the local smoke with synthetic credentials. Hosted staging, production and their live smoke are deferred by the owner.
- [x] **BE-12.02 — Exercise rollback, feature disablement and in-flight recovery.** Acceptance: Committed artifacts preserved.
- [x] **BE-12.03 — Publish integration pack.** Acceptance: OpenAPI, schemas, event examples, fixtures, auth/error/recovery semantics and compatibility notes.
- [x] **BE-12.04 — Sign off the local backend P0 gates.** The owner accepted the Phase 11 evidence and approved the local handover. No critical defect remained in the verified fixture scope.
- [x] **BE-12.05 — Promote through the approved local branch workflow.** The owner designated `develop` for fast-forward promotion from `hotfix/llm-consolidated`.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Local handover evidence

- The [backend integration pack](../../../docs/operations/backend-handover.md) links the two API contract surfaces, schema export, event fixtures, scoped authorization and recovery behavior. All handover links resolved.
- Rehearsed against an isolated SQLite database and private synthetic principal file. The local mock finished all six documentation stages. A separate reviewer approved the final stage, and the immutable revision and approval survived feature disablement, restart and application rollback.
- The current workflow process booted with the model disabled under local staging and production settings. A waiting run continued awaiting input. A fixture simulating an interrupted process came back as `ERROR/INTERRUPTED`, and the finished run's durable events replayed. Rolling back the disabled process to `7da7b91` preserved document, approval and recovered run state.
- Node 24.7 and Bun 1.4.5 booted as separate loopback processes using injected synthetic principal, service-token and encryption-key material and independent SQLite databases. Both processes passed readiness. The research API resolved a scoped workflow project, refused an unauthenticated read, and served all 33 OpenAPI paths.
- On 2026-12-07 the owner approved the local handover and selected `develop` for promotion. Hosted staging and production verification, external research transfer and Phase 13 remain deferred. A hosted release still requires an originating-job grant, a content transfer policy and hosted P0 acceptance.
