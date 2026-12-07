# Backend gaps for the local end-to-end milestone

| Priority | Meaning |
| --- | --- |
| H | Required to complete a local research path or to enforce a boundary it relies on |
| M | Important after the first vertical slice or before broader local use |
| L | Deferred beyond the local milestone |

## High priority

| Gap | Current evidence | Acceptance |
| --- | --- | --- |
| Local entry point and authoritative state (`APP_API`, `RUNNER`, `GUARD`) | The loopback `/api/v1` service and API workspace cover authenticated fixture creation, queries, assessment and gated commands. Browser drafts use their own policy and storage. | Start one local service, authenticate author/reviewer callers, and use one runner through project creation, intake, state queries, gate assessment, mutations, and restart. Keep unauthorised actions out of persistence. |
| Repository scope and snapshot provenance (`GIT_PORT`, `PROVENANCE`, `G01`) | The browser reads a pinned GitHub tree. A workflow snapshot accepts a SHA and `scopeRef` without resolving the reference or verifying the commit. | Bind an authorised repo, path scope and SHA server-side. Record durable evidence that the pin resolved, store the journey anchor and reject out-of-scope input before fetching or accepting a snapshot. |
| Shared intake, evidence and lineage (`RESEARCH_SCHEMA`, `ARTIFACT_SCHEMA`, `GRAPH`) | The runner persists validated Sensai intake and resolves scoped fixture `E<n>` IDs into reviewed workflow lineage. Studio projects facts from the active intake artifact. | Persist method and sampling decisions, authorise real source records, and preserve evidence IDs and revisions through reviewed findings and the final decision or handoff. Show unknowns and reject unresolved or cross-project references. |
| Approval, consent and fixture separation (`APPROVAL_SCHEMA`, `CONSENT`, `GATE_POLICY`) | The gate checks human reviewers, deterministic validation, exact artifact digest, review separation and protocol-bound consent. The local evidence register accepts synthetic fixtures. Approval records still need full scope, expiry and policy binding. | Bind approvals to project, action, digest and policy with expiry. Verify consent and real-source eligibility for research completion. Exercise consent denial, withdrawal, expiry and downstream invalidation. |
| Durable retries, revision and recovery (`RUNNER`, `REFRESH`, `DB_PRIVACY`) | SQLite uses compare-and-swap and a unique project/key constraint. Replay binds the original actor, role and payload digest (`server/runner.ts` `#replay`). The studio documentation tables have a `schema_version` with forward-only migrations and recover interrupted runs. The research `projects`, `journal` and `audit` tables are versioned as the `workflow` component in the same `schema_version` table, with forward-only migrations. v1.0 files are adopted unchanged, and newer files are refused (v1.1 backend phase 2). | Cover same-key concurrent retries, actor changes, stale writes, partial failure and restart. Keep one durable transition per accepted command, define replay response semantics, and add versioned state loading and migration rules. |
| End-to-end survey, PMF, usability and synthesis (`CSV_IMPORT`, `TEST_POC`, `G02`–`G04`) | The engine makes method and sampling plans. The workbench makes drafts. The runner accepts structured readouts, but there is no governed local import or complete research-path check. | Run one reproducible, explicitly synthetic project from authorised pin and intake through a survey/discovery readout, PMF decision, usability evidence, and reviewed synthesis. Show missing evidence, consent and approval as explicit holds. Use verified authorised evidence before claiming actual research completion. |
| Participant consent bound to protocol consent (`CONSENT`, ADR 0004) | `api/` records per-participant purpose grants, and the workflow records protocol-level consent authority (`protocolId`, `authorityRef`, `expiresAt`). Neither references the other. | Require each participant consent decision in `api/` to name an active, unexpired workflow consent record. Reject collection when that record is revoked or expired, and cover withdrawal on both sides. |
| Evidence segments linked to readouts (`ARTIFACT_SCHEMA`, `GRAPH`, ADR 0004) | `api/` stores provider evidence segments, and workflow readouts record aggregate `sourceRef`, counts and `consentRefs`. `ux_report` findings cite readouts, so a finding cannot be traced to its segments. | Record which segments each readout summarises, keep the link through revisions and redaction, and show the segment trail from a finding without moving raw content into the workflow store. |

## Medium priority

| Gap | Acceptance |
| --- | --- |
| Broader graph inspection and refresh | Expose evidence and code lineage, support filtering and revision comparison, and drive targeted refresh from changed repo pins, hypotheses, or consent. |
| Local policy defaults and maintenance | Resolve maturity and threshold choices with the project owner. Add retention execution, export/deletion behaviour, audit pagination and recovery documentation before broadening data use. |
| Engine and runner developer checks | Add a backend-inclusive typecheck and CI for runtime schemas, state transitions, retries, and browser-to-runner contract changes. Build or package the engine for the chosen Node execution boundary. |
| Live model adapters and smoke (A3) | Anthropic and OpenAI adapters sit behind `GenerationProvider` with catalogue-driven readiness and `MODEL_UNAVAILABLE` for missing credentials; only the runtime boundary is tested, with a fake adapter factory. Add fake-HTTP contract tests for each adapter (success, malformed output, 401/429/5xx, timeout, cancellation) and one owner-approved synthetic live smoke per enabled provider. Keep CI credential-free and logs content-free. |
| Catalogue freshness | `config/llm/*.yaml` pins vendor labels, limits and prices at `retrieved_at`; nothing detects vendor drift. Re-verify vendor documentation before enabling a provider, update both files together, and keep the date-equality validation. |
| Research authoring coverage | Extend reusable survey instrument, persona and recruiting aids after the first guided workflow. Keep sampling limitations and evidence status visible. |

## Low priority

- Hosted multi-user identity, infrastructure, and service operations.
- Native Claude/Codex plugin installation, packaging, and installed-hook smoke tests.
- Additional model providers beyond the A3 Anthropic/OpenAI adapters, automated survey distribution, external issue write-back, and live UX capture or replay.

Use the local runner and authenticated G01 fixture as the base for repository authorisation and the intake-to-evidence bridge. Resolve the [open project decisions](../.archive/active-plan/spec/open-decisions.md) as each acceptance criterion requires them.
