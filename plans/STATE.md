# Userly project state

Updated 2026-12-07. The engineering transition is tracked in the [refactor register](refactor/README.md): RF-00 to RF-09 are accepted and RF-10 verification is complete; promotion to `main` awaits a human release decision. The Userly research workbench and loopback API are available. The first milestone is a local end-to-end research workflow for one authorised repo, one pinned commit and one journey. The milestone remains open. Verification uses synthetic fixtures without participant data.

## LLM models — selection (A2), live adapters (A3) and backend handover

This slice keeps model choice and provider code separable. **A2** is provider → model selection: [providers.yaml](../config/llm/providers.yaml) and [models.yaml](../config/llm/models.yaml) are the only catalogue, the Settings picker filters models by provider and stores one choice per authenticated principal, and `start`/`regenerate` send that choice for server validation and recording on the run. **A3** is the live adapter boundary: [adapters.ts](../server/llm/adapters.ts) implements Anthropic and OpenAI behind the existing `GenerationProvider` interface, and [model-provider.ts](../server/model-provider.ts) resolves catalogue entries, deployment defaults, readiness and credentials. Stage orchestration imports no vendor SDK, so a new provider is one catalogue entry plus one adapter.

A missing adapter or credential is `MODEL_UNAVAILABLE`; an explicit choice is never silently replaced. Vendor calls use a bounded timeout and `maxRetries: 0`; the existing executor owns the single repair/retry loop. Prompts, responses and credentials stay out of errors, logs and the browser bundle.

| Package | Status | Open acceptance work |
| --- | --- | --- |
| A2 — selection and persistence | Implemented and tested with fake adapters | None for this slice. |
| A3 — live Anthropic/OpenAI adapters | Implemented; exercised only through the runtime boundary | Fake-HTTP adapter tests and one owner-approved synthetic live call per enabled provider. No live call has been made. |

The backend programme BE-00–BE-12 is complete for local handover (`94e30c6`; `server/llm-*.ts`, `tests/llm-*.test.ts`; the PRD is archived under [plans/.archive/backend/userly-llm-phases](.archive/backend/userly-llm-phases/README.md)). The frontend programme FE-00–FE-12 is on `codex/llm-userly-front` (`6fd3b4c`, synthetic fixtures) and is not merged. Hosted rollout and Phase 13 remain deferred. Reconcile this A2/A3 slice with the gateway before widening provider use.

## Engineering state

| Area | State | Evidence |
| --- | --- | --- |
| Source integration | Verified | The workbench resolves the local Sensai engine, and Userly exports engine and workflow contracts together. [Source provenance](../docs/adr/0002-userly-backend-baseline.md) records the scope. |
| Research engine | Verified on imported fixtures | Deterministic intake, methods, sampling and evidence checks passed. The engine-only suite retains golden and negative checks for the inherited file runtime. |
| Workflow runtime | Verified with synthetic fixtures | The gate revalidates approval targets and restricts approvals to independent human reviewers. The runner persists canonical intake, registers Sensai evidence, resolves IDs into artifact lineage, and reloads state and history from SQLite. [ADR 0005](../docs/adr/0005-research-engine-runtime-ownership.md) records ownership. |
| Local service and workbench integration | Fixture slice | The single-page workbench opens an authenticated API view for scoped phase, lineage and history queries. Synthetic commands run through the SQLite-backed gate. Browser drafts retain their own persisted format. |
| Change propagation | Executed invalidation (no auto-regeneration) | Studio documents: changing an input moves the dependent finished stages to STALE, and nothing is regenerated. Research artifacts: planning only, as follows. | `#project/propagate` plans a revision from any artifact. It can reach back to chosen upstream artifacts and then forward through dependants and nine derived documents (PRD, architecture, system design and others). A human/agent toggle renders plain-language steps or an ID-addressed sequence ending in one prompt per step. Plans are pure and are not persisted or executed. Token figures are static estimates, and next-tool prediction has no journal history wired yet. |
| Research studio: documentation lifecycle | Verified with deterministic templates and fake adapters | Six stages run end to end through the API and the browser. Each stage has an execution state, a behaviour profile, versioned documents, context inheritance, revision conflicts, section regeneration, invalidation, cancellation, bounded retry and repair, and recovery of interrupted runs. EV-SM-01…25 are in [evals/state-management](../evals/state-management/catalog.json). Model generation is selectable through the A2/A3 slice above and the backend BE-00–BE-12 handover is merged. Live provider calls remain unverified; the SDK adapter behaviour is exercised through fake HTTP adapters. |
| External research API (`api/`) | Verified with fake providers and the real workflow server in-process | Bun and Hono serve all 33 operations in the revised `external_openapi.yaml` ([ADR 0004](../docs/adr/0004-single-ownership-research-api.md)). Projects, phases, findings, reviews and credentials are read and written through the workflow server only. `api/` stores participants, consent decisions, evidence, jobs, provider records and synthesis drafts behind asynchronous repository ports. No live provider calls or real participant data were used. See [api/README.md](../api/README.md). |
| Full research path | Open | Repository authorisation, real-source evidence ingestion, production approval binding and consent, and end-to-end research checks remain in the [high-priority triage](GAPS.md). G05 live capture is post-POC. |
| Metacognitive 3-loop memory (`packages/metacognitive-memory/`) | Verified with synthetic fixtures | Host-agnostic 3-loop memory runtime (inner fast-event threat triage + alternative pathway matrix, bounded middle session checkpoints, append-only outer interpretive themes), deterministic state machine, cross-loop statistical interaction engine, epoch ML feature pipeline, configurable PostgreSQL `Metacognitive_observations` adapter/SQL migrations, and `.agents/skills/metacognitive-pivot/SKILL.md`. PostgreSQL runtime activation remains subject to `RD-02`. |

## Frontend intelligence programme

The Studio frontend now uses the published `llm-event-1` contracts and can exercise streamed previews, restart cursors, scoped run controls, edited artifact revisions and independent review with the in-memory synthetic service. Stage snapshots and persisted documents remain authoritative. Root tests passed 110 and Chrome Playwright passed 37 with one opt-in audit skipped. The first Anthropic inference attempt received a billing or API-credit rejection. After credits became available, the live gateway smoke passed with validated structured output, streaming and reported token usage. Live Studio integration depends on BE-07, BE-08, BE-12 and explicit authorization. See [implementation and phase status](../llm/frontend/userly-llm-frontend/implementation-status.md).

## Per-project lifecycle

The backend starts a new project at revision `0` with an empty artifact collection and consent ledger. Each phase has its own persisted state, active artifact IDs, and a staleness flag when invalidated. The runner derives display status (`not_started`, `in_progress`, `awaiting_review`, or `complete`) and available transitions from the [phase machine](../src/workflow/machine.ts). Project mode is explicit, and the [contract inventory](../docs/CONTRACTS.md) records the remaining enforcement for the fixture/research boundary.

| Phase | Gate | Initial state |
| --- | --- | --- |
| Ideation | G01 | `idea` |
| Current state and intent | G01 | `unscoped` |
| User survey | G02 | `planning` |
| PMF exploration | G03 | `hypothesis` |
| Design | G04 | `briefing` |
| Development | G04 | `scoping` |
| Usability research | G04 | `protocol` |
| UX research synthesis | G04 | `synthesis` |
| Deployment | G04 | `planning` |
| Live UX planning | G05 | `planning` |

Live UX planning is post-POC; every other phase is in POC scope. This table is checked against `src/workflow/machine.ts` by `tests/contract-docs.test.ts`.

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
| Backend TypeScript | `bun run typecheck` now also runs the strict `tsconfig.server.json` check over `server/`, `src/workflow/`, `src/llm/`, `scripts/` and the root tests, so `bun run build` fails on server/contract drift. |
| Archived specifications and evaluation runner | 289 entries, 888 dependencies, 55 eval contracts and 14 runner unit tests passed. Codex harness checks were static. |
| `api/` Bun 1.3.14 | `bun run typecheck` passed. `bun test` passed 86 tests against the real workflow server in-process, with 97.6% line and 93.5% function coverage for `api/` code. These include the store conformance suite, the v1→v2 migration, orphaned-project handling, least-privilege roles, the failed-authentication limit and atomic idempotency. `bun run contract:check` matched 33 paths. An independent review's six findings were fixed with regression tests. A live two-process boot smoke test was not run. |
| G00–G04 evaluation catalog | 31 `NOT_IMPLEMENTED`, 3 `HOLD_REVIEW`. The runner reported `NOT_PASS` for the selection, with research readiness unevaluated and no phase promotion. |

| Refactor Phase 00 baseline on `develop` `539d8db` (Node 24.7) | Typecheck, build, contracts, engine (260), `api/` (87, 33 paths) and archive checks passed. **Root unit tests: 157 of 176 passed; Chrome: 32 passed, 5 failed** (`llm-stream.spec.ts`). The failures followed the `codex/llm-userly-front` merge. See [Phase 00 record](refactor/phase-00-baseline.md). |
| LLM backend wiring restored (`fix/restore-llm-backend-wiring`, Node 24.7) | The `87c9ffa` collapse had kept only the A2/A3 side of `server/{http,start,stage-service}.ts` and left the executor on BE, so the BE-00–BE-12 routes were unreachable and catalogue model selection never reached the executor. The fix reconciles both: **unit 181 of 181 (including 5 new model-policy tests), Chrome 37 passed with 1 opt-in skip**, strict server typecheck clean, build and contracts passed. A real `server/start.ts` boot (`LLM_MODE=mock`, custom `USERLY_API_PORT`) served `/health/ready`, `/models` and `/contracts` with `llm`, completed the six-stage `scripts/llm-fixture-journey.ts`, and shut down cleanly. An independent review found no merge losses. It flagged that A2/A3 had let research projects default to an external catalogue model, against the BE data rule. That rule is now enforced (see `docs/CONTRACTS.md`). Open low-severity follow-ups: a run resumed after a restart in a different `LLM_MODE` keeps its original provider label, and fixture stage views report `model: null`. |
| `packages/metacognitive-memory` (`develop`, Bun 1.4.5) | `tsc --noEmit` and root `bun run typecheck` passed (0 errors); `bun test --coverage` passed 21 of 21 tests (108 assertions, 95.37% function / 91.45% line coverage) across `core.test.ts`, `loops-and-analytics.test.ts`, `conformance.test.ts` (InMemory + `bun:sqlite`), and `invoker-and-edge-cases.test.ts` (`PathwayInvoker` PASS/HOLD/BLOCK, Postgres 4-port bundle, `EV-MC-01..10`). Deterministic CLI `triage` smoke passed. |

The workbench and application package checks cover implementation behavior. A real project advances only through its research gates and approvals.
