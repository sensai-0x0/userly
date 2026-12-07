# Userly project state

Updated 2026-12-07. The Userly research workbench and loopback API are available. The first milestone is a local end-to-end research workflow for one authorised repo, one pinned commit and one journey. The milestone remains open. Verification uses synthetic fixtures without participant data.

<<<<<<< HEAD
## LLM models — selection (A2) and live adapters (A3)

This slice keeps model choice and provider code separable. **A2** is provider → model selection: [providers.yaml](../config/llm/providers.yaml) and [models.yaml](../config/llm/models.yaml) are the only catalogue, the Settings picker filters models by provider and stores one choice per authenticated principal, and `start`/`regenerate` send that choice for server validation and recording on the run. **A3** is the live adapter boundary: [adapters.ts](../server/llm/adapters.ts) implements Anthropic and OpenAI behind the existing `GenerationProvider` interface, and [model-provider.ts](../server/model-provider.ts) resolves catalogue entries, deployment defaults, readiness and credentials. Stage orchestration imports no vendor SDK, so a new provider is one catalogue entry plus one adapter.

A missing adapter or credential is `MODEL_UNAVAILABLE`; an explicit choice is never silently replaced. Vendor calls use a bounded timeout and `maxRetries: 0`; the existing executor owns the single repair/retry loop. Prompts, responses and credentials stay out of errors, logs and the browser bundle.

| Package | Status | Open acceptance work |
| --- | --- | --- |
| A2 — selection and persistence | Implemented and tested with fake adapters | None for this slice. |
| A3 — live Anthropic/OpenAI adapters | Implemented; exercised only through the runtime boundary | Fake-HTTP adapter tests and one owner-approved synthetic live call per enabled provider. No live call has been made. |

Earlier LLM programmes are not merged here. The backend programme BE-00–BE-12 is complete for local handover on `develop` (`94e30c6`, files `server/llm-*.ts`, tests `tests/llm-*.test.ts`; the PRD now sits under [plans/backend/userly-llm-phases](backend/userly-llm-phases/README.md)). The frontend programme FE-00–FE-12 is on `codex/llm-userly-front` (`6fd3b4c`, synthetic fixtures; docs under `llm/frontend/userly-llm-frontend/` on that branch) and is not merged. Reconcile this A2/A3 slice with that gateway before either branch lands on `main`.
=======
## LLM integration

The [backend phase PRD](../llm/backend/userly-llm-phases/README.md) is authoritative for LLM integration. [LLM-00](../llm/backend/userly-llm-phases/phase-00.md) records the pinned baseline and the [approved model boundary](../docs/adr/0006-model-gateway-boundary.md). The [research API ownership refactor](../docs/adr/0004-single-ownership-research-api.md) is integrated. The root suite passed 98 tests, Chrome passed 22 with one opt-in audit skip, and the API typecheck, 85 tests and 33-path contract check passed. [BE-01](../llm/backend/userly-llm-phases/phase-01.md) added the invocation domain and passed 103 root tests. [BE-02](../llm/backend/userly-llm-phases/phase-02.md) added versioned contracts and event fixtures. All 107 root tests and the 33-path API contract check passed. [BE-03](../llm/backend/userly-llm-phases/phase-03.md) added versioned SQLite invocation storage. All 113 root tests passed, including concurrent reservations and backup/restore. [BE-04](../llm/backend/userly-llm-phases/phase-04.md) added environment validation and readiness. All 117 root tests passed, and neither synthetic server-only credential appeared in the client build. [BE-05](../llm/backend/userly-llm-phases/phase-05.md) passed the approved live Anthropic gateway smoke after credits became available. [BE-06](../llm/backend/userly-llm-phases/phase-06.md) verified stage-specific task metadata, bounded prompt composition and scoped evidence validation with synthetic fixtures. [BE-07](../llm/backend/userly-llm-phases/phase-07.md) wired fixture Studio and optional assistance through the local gateway, verified atomic document finalisation and safe instruction boundaries, and passed 150 root tests. [BE-08](../llm/backend/userly-llm-phases/phase-08.md) added scoped HTTP event replay, instructions, usage and diagnostics. The independent client completed all six fixture documentation stages against the running workflow server. All 153 root tests passed. [BE-09](../llm/backend/userly-llm-phases/phase-09.md) verified the local security boundary, including scoped reads, concurrent approval, credential rotation and erasure of correction text. The root suite passed 156 tests. [BE-10](../llm/backend/userly-llm-phases/phase-10.md) verified local operator diagnostics, trace correlation and atomic budget enforcement. The root suite passed 157 tests. [BE-11](../llm/backend/userly-llm-phases/phase-11.md) passed 160 root, 260 engine, 87 API and 29 browser tests. The owner accepted the local load evidence and the revised prompt’s three passing synthetic Anthropic cases. [BE-12](../llm/backend/userly-llm-phases/phase-12.md) passed local disablement, recovery and application rollback. The [integration pack](../docs/operations/backend-handover.md) and the two-process readiness smoke passed. The owner approved the local handover on `develop`. Hosted rollout and Phase 13 remain deferred.
>>>>>>> develop

## Engineering state

| Area | State | Evidence |
| --- | --- | --- |
| Source integration | Verified | The workbench resolves the local Sensai engine, and Userly exports engine and workflow contracts together. [Source provenance](../docs/adr/0002-userly-backend-baseline.md) records the scope. |
| Research engine | Verified on imported fixtures | Deterministic intake, methods, sampling and evidence checks passed. The engine-only suite retains golden and negative checks for the inherited file runtime. |
| Workflow runtime | Verified with synthetic fixtures | The gate revalidates approval targets and restricts approvals to independent human reviewers. The runner persists canonical intake, registers Sensai evidence, resolves IDs into artifact lineage, and reloads state and history from SQLite. [ADR 0005](../docs/adr/0005-research-engine-runtime-ownership.md) records ownership. |
| Local service and workbench integration | Fixture slice | The single-page workbench opens an authenticated API view for scoped phase, lineage and history queries. Synthetic commands run through the SQLite-backed gate. Browser drafts retain their own persisted format. |
| Change propagation | Executed invalidation (no auto-regeneration) | Studio documents: changing an input moves the dependent finished stages to STALE, and nothing is regenerated. Research artifacts: planning only, as follows. | `#project/propagate` plans a revision from any artifact. It can reach back to chosen upstream artifacts and then forward through dependants and nine derived documents (PRD, architecture, system design and others). A human/agent toggle renders plain-language steps or an ID-addressed sequence ending in one prompt per step. Plans are pure and are not persisted or executed. Token figures are static estimates, and next-tool prediction has no journal history wired yet. |
<<<<<<< HEAD
| Research studio: documentation lifecycle | Verified with deterministic templates | Six stages run end to end through the API and the browser. Each stage has an execution state, a behaviour profile, versioned documents, context inheritance, revision conflicts, section regeneration, invalidation, cancellation, bounded retry and repair, and recovery of interrupted runs. EV-SM-01…23 are in [evals/state-management](../evals/state-management/catalog.json). Model generation is selectable through the A2/A3 slice above; the SDK adapter bodies and live provider calls remain unverified. The model path is otherwise exercised with fake providers. |
=======
| Research studio: documentation lifecycle | Verified with deterministic templates | Six stages run end to end through the API and the browser. Each stage has an execution state, a behaviour profile, versioned documents, context inheritance, revision conflicts, section regeneration, invalidation, cancellation, bounded retry and repair, and recovery of interrupted runs. EV-SM-01…25 are in [evals/state-management](../evals/state-management/catalog.json). Live-model generation is **unverified**: no provider is bundled because adding `@anthropic-ai/sdk` needs approval. The model path was exercised only with fake providers. |
>>>>>>> develop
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
| `bun run test` (Node 24.7) | 113 passed with both ownership changes, including workflow sessions and operators, intake revision projection, approval denial, scoped evidence lookup and evidence lineage. |
| `node --experimental-strip-types --test tests/*.test.ts` (Node 23.4) | 126 passed, including catalogue cross-file validation, per-principal preference round-trips, explicit-model recording, and `MODEL_UNAVAILABLE` rejection before a run is persisted. |
| `bun run typecheck`, server strict one-off, `bun run build`, `bun run contracts` | Passed. The catalogue is emitted as JSON; `dist/` contains no YAML parser or credential variable names. The HTTP contract includes `/models`. |
| Live provider smoke (A3) | Not run. No approved credentials or external calls were used. |
| Studio browser regression (Chrome) | 8 passed: the six-stage journey, ideation finish and reload, calm reconnect, study framing, lifecycle expansion, reduced motion, artifacts and axe, and the disconnected connect form. |
| Production workbench and browser | `bun run build` passed. `PLAYWRIGHT_CHANNEL=chrome bun run test:browser` passed 29 cases, including the 10 archived WORKSPACE browser cases. The opt-in audit capture was skipped. |
| Design review | Recorded in [reviews.md](state-management/phases-0612/reviews.md). Four HIGH accessibility findings were fixed: one live region, a non-assertive background error, focus after actions, and quiet section actions. M5–M10 and L11–L16 remain open. |
| Studio evaluations | EV-SM-01…25 are registered in `evals/state-management/` and each traces to an executed test (`tests/eval-catalog.test.ts`). They were verified with deterministic templates and fake providers only. A live model was not exercised. |
| Independent review | A read-only reviewer reported 2 HIGH, 3 MEDIUM and 5 LOW issues. All HIGH and MEDIUM issues and L1–L2 were fixed and have regression tests. L3–L5 remain open: approval CAS, snapshot growth and retry operation choice. |
| Contract export | Parsed successfully with three active engine schemas, three reference file schemas, ten workflow phases, and seventeen artifact kinds. |
| Engine `bun run verify` | Typecheck passed. 260 tests passed, with 99.55% line coverage and 100% function coverage. The installed dependency versions came from the upstream local checkout. |
| Backend TypeScript | A strict one-off check passed for `server/`, `src/workflow/` (including `stages/`) and the backend tests. The default app typecheck remains scoped to `src/`. |
| Archived specifications and evaluation runner | 289 entries, 888 dependencies, 55 eval contracts and 14 runner unit tests passed. Codex harness checks were static. |
| `api/` Bun 1.3.14 | `bun run typecheck` passed. `bun test` passed 86 tests against the real workflow server in-process, with 97.6% line and 93.5% function coverage for `api/` code. These include the store conformance suite, the v1→v2 migration, orphaned-project handling, least-privilege roles, the failed-authentication limit and atomic idempotency. `bun run contract:check` matched 33 paths. An independent review's six findings were fixed with regression tests. A live two-process boot smoke test was not run. |
| G00–G04 evaluation catalog | 31 `NOT_IMPLEMENTED`, 3 `HOLD_REVIEW`. The runner reported `NOT_PASS` for the selection, with research readiness unevaluated and no phase promotion. |

The workbench and application package checks cover implementation behavior. A real project advances only through its research gates and approvals.
