# Userly project state

Updated 2026-12-07. The Userly research workbench and loopback API are available. The first milestone is a local end-to-end research workflow for one authorised repo, one pinned commit and one journey. The milestone remains open. Verification uses synthetic fixtures without participant data.

## Engineering state

| Area | State | Evidence |
| --- | --- | --- |
| Source integration | Verified | The workbench resolves the local Sensai engine, and Userly exports engine and workflow contracts together. [Source provenance](../docs/adr/0002-userly-backend-baseline.md) records the scope. |
| Research engine | Verified on imported fixtures | Deterministic intake, methods, sampling and evidence checks passed. The engine-only suite retains golden and negative checks for the inherited file runtime. |
| Workflow runtime | Verified with synthetic fixtures | The gate revalidates approval targets and restricts approvals to independent human reviewers. The runner persists canonical intake, registers Sensai evidence, resolves IDs into artifact lineage, and reloads state and history from SQLite. [ADR 0005](../docs/adr/0005-research-engine-runtime-ownership.md) records ownership. |
| Local service and workbench integration | Fixture slice | The single-page workbench opens an authenticated API view for scoped phase, lineage and history queries. Synthetic commands run through the SQLite-backed gate. Browser drafts retain their own persisted format. |
| Change propagation | Executed invalidation (no auto-regeneration) | Studio documents: changing an input moves the dependent finished stages to STALE, and nothing is regenerated. Research artifacts: planning only, as follows. | `#project/propagate` plans a revision from any artifact. It can reach back to chosen upstream artifacts and then forward through dependants and nine derived documents (PRD, architecture, system design and others). A human/agent toggle renders plain-language steps or an ID-addressed sequence ending in one prompt per step. Plans are pure and are not persisted or executed. Token figures are static estimates, and next-tool prediction has no journal history wired yet. |
| Research studio: documentation lifecycle | Verified with deterministic templates | Six stages run end to end through the API and the browser. Each stage has an execution state, a behaviour profile, versioned documents, context inheritance, revision conflicts, section regeneration, invalidation, cancellation, bounded retry and repair, and recovery of interrupted runs. EV-SM-01…23 are in [evals/state-management](../evals/state-management/catalog.json). Live-model generation is **unverified**: no provider is bundled because adding `@anthropic-ai/sdk` needs approval. The model path was exercised only with fake providers. |
| Settings and experiment Quick Start (`feat/settings`) | Local fixture slice | Settings has User and Application views, an integrations catalogue sourced from the provider guides, and optional cached status for operators. Expanding a provider shows its purpose and setup while the other providers blur. Quick Start runs six stages over a synthetic checkout example. The Studio wand sends an explicit, revision-bound preview request and shows the result beside the original. Preview state is scoped to the connected tab. The preview API and browser were verified with a fake model; the installed local Ollama model timed out in the adapter smoke test. See [local setup](../README.md#settings-and-integrations). |
| External research API (`api/`) | Verified with fake providers and the real workflow server in-process | Bun and Hono serve all 33 operations in the revised `external_openapi.yaml` ([ADR 0004](../docs/adr/0004-single-ownership-research-api.md)). Projects, phases, findings, reviews and credentials are read and written through the workflow server only. `api/` stores participants, consent decisions, evidence, jobs, provider records and synthesis drafts behind asynchronous repository ports. No live provider calls or real participant data were used. See [api/README.md](../api/README.md). |
| Full research path | Open | Repository authorisation, real-source evidence ingestion, production approval binding and consent, and end-to-end research checks remain in the [high-priority triage](GAPS.md). G05 live capture is post-POC. |

## Per-project lifecycle

The backend starts a new project at revision `0` with an empty artifact collection and consent ledger. Each phase has its own persisted state, active artifact IDs, and a staleness flag when invalidated. The runner derives display status (`not_started`, `in_progress`, `awaiting_review`, or `complete`) and available transitions from the [phase machine](../src/workflow/machine.ts). Project mode is explicit, and the [contract inventory](../docs/CONTRACTS.md) records the remaining enforcement for the fixture/research boundary.

| Phase | Gate | Initial state |
| --- | --- | --- |
| Context | G01 | `unscoped` |
| Survey | G02 | `planning` |
| PMF | G03 | `hypothesis` |
| Design | G04 | `briefing` |
| Development | G04 | `scoping` |
| Usability | G04 | `protocol` |
| Synthesis | G04 | `synthesis` |
| Live planning | G05 | `planning` |

A successful command advances the project revision and appends a journal entry. The runner rejects denied writes and emits redacted audit records for failures caught during execution. Reopening or withdrawing consent can supersede dependent artifacts and set affected phases stale. Preserve historical revisions when changing project state.

## Verification

| Check | Observed result |
| --- | --- |
| `bun install --frozen-lockfile` | Bun is the only package manager. A clean install from `bun.lock` passed. The engine installs as a copy of `packages/research-engine`. Its resolved versions matched the retired `package-lock.json` before that file was removed. |
| `bun run test` (Node 24.23) | 114 passed, including workflow ownership, fixture enhancement preview, revision checks and document preservation. |
| Production workbench and browser | `bun run build` passed. Chrome Playwright passed 32 cases, including provider details, six-stage Quick Start, revision-bound Studio enhancement and the 10 archived WORKSPACE cases. The opt-in audit capture was skipped. |
| Design review | Recorded in [reviews.md](state-management/phases-0612/reviews.md). Four HIGH accessibility findings were fixed: one live region, a non-assertive background error, focus after actions, and quiet section actions. M5–M10 and L11–L16 remain open. |
| Studio evaluations | EV-SM-01…23 are registered in `evals/state-management/` and each traces to an executed test (`tests/eval-catalog.test.ts`). They were verified with deterministic templates and fake providers only. A live model was not exercised. |
| Independent review | A read-only reviewer reported 2 HIGH, 3 MEDIUM and 5 LOW issues. All HIGH and MEDIUM issues and L1–L2 were fixed and have regression tests. L3–L5 remain open: approval CAS, snapshot growth and retry operation choice. |
| Contract export | Parsed successfully with three active engine schemas, three reference file schemas, ten workflow phases, and seventeen artifact kinds. |
| Engine `bun run verify` | Typecheck passed. 260 tests passed, with 99.55% line coverage and 100% function coverage. The installed dependency versions came from the upstream local checkout. |
| Backend TypeScript | A strict one-off check passed for `server/`, `src/workflow/` (including `stages/`) and the backend tests. The default app typecheck remains scoped to `src/`. |
| Archived specifications and evaluation runner | 289 entries, 888 dependencies, 55 eval contracts and 14 runner unit tests passed. Codex harness checks were static. |
| `api/` Bun 1.3.14 | `bun run typecheck` passed. `bun test` passed 86 tests against the real workflow server in-process, with 97.6% line and 93.5% function coverage for `api/` code. These include the store conformance suite, the v1→v2 migration, orphaned-project handling, least-privilege roles, the failed-authentication limit and atomic idempotency. `bun run contract:check` matched 33 paths. An independent review's six findings were fixed with regression tests. A live two-process boot smoke test was not run. |
| G00–G04 evaluation catalog | 31 `NOT_IMPLEMENTED`, 3 `HOLD_REVIEW`. The runner reported `NOT_PASS` for the selection, with research readiness unevaluated and no phase promotion. |

The workbench and application package checks cover implementation behavior. A real project advances only through its research gates and approvals.
