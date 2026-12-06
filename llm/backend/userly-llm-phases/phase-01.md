# Phase 01 — Domain data model

**Parent:** BE-01 | **Dependencies:** 00 | **Status:** VERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** Existing workflow contracts, research-engine and server domain modules. Paths are candidates pending inspection.

## Child tasks

- [x] **BE-01.01 — Define run, task, attempt and instruction identities.** Acceptance: Stable IDs, tenant/project scope, relationships and lifecycle invariants.
- [x] **BE-01.02 — Define context snapshot, prompt version and model profile.** Acceptance: Reproducible context references and versioned configuration.
- [x] **BE-01.03 — Define artifact versions, evidence references and approval records.** Acceptance: Separate generated, validated and approved content.
- [x] **BE-01.04 — Define usage, budget reservations and failure records.** Acceptance: Account for unknown usage and concurrent requests.
- [x] **BE-01.05 — Map existing entities and four execution states.** Acceptance: Preserve existing semantics; cancellation and approval are separate dimensions.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Domain ownership and checks

The [invocation domain](../../../server/llm-domain.ts) references existing owner IDs. Stage work uses the Studio run ID, assistance uses its trace ID and API work uses its durable job ID. Each task has a UUID and an idempotency key in authenticated tenant/project scope. Every provider attempt has a separate UUID, sequence and budget reservation. An instruction keeps its order within the owning Studio run and records the task that consumed it. The owning service supplies actor, project and tenant scope. Local deployment has one tenant.

A snapshot binds the project revision, existing context/document revisions and ordered evidence references to a digest. It carries no context values. Prompt, schema, model profile and data policy references carry explicit versions. References identify a document revision, workflow artifact or API synthesis draft. Review facts remain in the owning approval store. A synthesis draft cannot be an approval target.

Budget amounts use integer millionths of a US dollar. Each reserved attempt counts toward concurrency, and settled unknown usage retains the reservation for the budget window. Explicit non-incurred usage releases the reservation. BE-03 owns atomic enforcement. Cancellation remains a run outcome, mapped to the existing `INACTIVE/CANCELLED` stage state by the reducer.

Verification under Node 24.7: all five [domain cases](../../../tests/llm-domain.test.ts) passed. A strict TypeScript check of the domain and tests passed. The root `bun run test` passed 103 tests. No runtime schema, database or API mutation was introduced. BE-02 adds provider contracts and events. BE-03 binds references and enforces accounting in storage.
