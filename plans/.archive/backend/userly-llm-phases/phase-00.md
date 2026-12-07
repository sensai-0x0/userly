# Phase 00 — Architecture reconciliation

**Parent:** BE-00 | **Dependencies:** None | **Status:** VERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** server/, api/, packages/research-engine/, ADRs. Paths are candidates pending inspection.

## Child tasks

- [x] **BE-00.01 — Inventory active backend entry points and provider calls.** Acceptance: Document call graph and deployment ownership.
- [x] **BE-00.02 — Read governance, ADRs and existing contracts.** Acceptance: Record constraints and canonical execution authority.
- [x] **BE-00.03 — Baseline tests and existing capabilities.** Acceptance: Record existing failures and classify requirements.
- [x] **BE-00.04 — Resolve shared package ownership and frontend freeze.** Acceptance: Approve boundary ADR; no duplicate provider or workflow authority.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Backend call graph at the baseline

| Entry point | Invocation path and deployment ownership |
| --- | --- |
| `bun run api` at the root | Node 24 runs `server/start.ts` on loopback. Vite proxies `/api/v1` to that service. The HTTP handler authenticates and scopes the project. Stage actions dispatch through `StageService`, `StageExecutor` and `produceSections` to an optional `GenerationProvider.generate`. The startup composition has an empty model registry, so the default implementation uses templates. Tests inject fake providers. |
| `POST /api/v1/projects/:id/assistance` | The workflow transport restricts assistance to fixtures. `suggest` checks the project revision and validates the response. Production wiring can select the deterministic `localProvider`. |
| `bun run start` in `api/` | Bun runs Hono and the job worker through `api/src/index.ts` and `createContainer`. The API Docker context is `api/`. Synthesis and evaluation dispatch through `services/research.ts`, `jobs/research-handlers.ts` and `createClaudeAdapter` to `Anthropic.beta.messages.parse` when a credential is configured. Provider health can call `models.retrieve`. This is the only direct Anthropic SDK call site found in the application. The baseline process cannot boot because its imported persistence modules are missing. |
| `packages/research-engine/` | The engine owns deterministic research methodology and evidence checks. It has no provider client. |
| Browser | The Studio clients use the workflow HTTP contracts. Browser drafts keep their own storage and lifecycle. |

## Requirement inventory

Status describes the pinned baseline, before LLM implementation.

| Requirement | Status | Evidence and remaining work |
| --- | --- | --- |
| FR-01 | Partial | The API has validated environment settings and a server-only Anthropic credential. Studio has only a provider selector. Unified profiles, limits and readiness are missing. |
| FR-02 | Defective | Studio accepts an injected generation provider, and the API has an Anthropic SDK adapter with structured outputs. The API cannot currently boot, and the two consumers have no common invocation path. |
| FR-03 | Partial | The behaviour registry selects a profile per stage. Capabilities, task identity and model selection still need a shared contract. |
| FR-04 | Partial | Document context carries versions and provenance, and the instruction composer fences untrusted content. An explicit context snapshot, token budget and transfer policy are missing. |
| FR-05 | Partial | Studio validates generated document sections and persists only valid output. The API checks structured synthesis and citation IDs. Cross-task contracts and independent grounding evaluations are missing. |
| FR-06 | Implemented for documents | The four-state reducer, deterministic completion and separate approval already work in the workflow runtime. Reuse them and verify the gateway integration. |
| FR-07 | Partial | SQLite run status and cancellation exist. Provider streaming, typed SSE and replay are missing. |
| FR-08 | Partial | Studio supports bounded retries, repair, a document checkpoint and interruption recovery. Durable invocation attempts, exact model call accounting and resume semantics need verification. |
| FR-09 | Partial | Scoped principals, governance gates and prompt fencing exist. The previous API adapter could pass consented participant content directly to Anthropic. Consent alone does not authorise that transfer. The new path needs a provider data policy and adversarial isolation checks. |
| FR-10 | Partial | Run records and safe step metadata exist. The API has health metrics. Shared reservations, unknown-usage accounting and privacy-filtered trace correlation are missing. |
| FR-11 | Partial | Workspace, browser and engine suites use deterministic inputs. A provider contract suite and approved live evaluations are missing. |
| FR-12 | Partial | Targeted section regeneration exists. There is no authorized instruction queue at safe boundaries. |
| FR-13 | Partial | The API has operator metrics and provider health; Studio has no scoped LLM capabilities, usage or diagnostic view. |
| FR-14 | Optional | Automatic Anthropic server-side fallback is present in the old adapter. Any future fallback requires explicit policy. Additional providers remain optional. |

## Verification and gate

Baseline: `77f6f5e4082abd3900e1ccf6123dd0fa9d499ba4`, a clean snapshot of the local `feat/llm` target. Tests used existing installed dependencies, Node 24.7 and Bun 1.4.5. Loopback was enabled for local HTTP and browser fixtures.

| Check | Observed result |
| --- | --- |
| Root `bun run test` | 95 passed |
| Root `bun run build` and `PLAYWRIGHT_CHANNEL=chrome bun run test:browser` | Build and 22 browser tests passed. One opt-in audit capture was skipped. |
| Root `bun run --silent contracts` | JSON parsed with `http`, `research` and `workflow` exports. The two tracked external OpenAPI copies were byte-identical at the baseline. |
| Engine `bun run verify` | Typecheck and 260 tests passed. |
| Archived spec, Codex and eval catalog validators and eval runner unit suite | 289 manifest entries, 888 links, 55 eval contracts and 14 runner tests passed. |
| API `bun run typecheck`, `bun test`, `bun run contract:check` | All failed to load missing `api/src/db` and repository modules. The test runner reported seven module-load failures. The deletion predates this phase (`7656d84`). |

The project owner approved the [model gateway boundary](../../../docs/adr/0006-model-gateway-boundary.md) and the integration of the verified [ADR 0004 ownership refactor](../../../docs/adr/0004-single-ownership-research-api.md) snapshot from the separate refactor worktree. With the refactor applied to the LLM base, the root suite passed 98 tests, the browser suite passed 22 with one opt-in audit skipped, and API typecheck, 85 tests and the 33-path API contract check passed. The two-process boot smoke could not start on the default workflow port because it was occupied. The API runtime contract matches `api/openapi/external_openapi.yaml`. Its root copy predates ADR 0004 and is tracked for reconciliation in BE-02.

Live Anthropic smoke tests, external trace export, budgets and production release require their own approval and evidence.
