# RF-01 — Reconcile architecture and instruction ownership

| Field | Value |
| --- | --- |
| State | **REVIEW**: the gate is met with explicitly blocked items (see [Gate assessment](#gate-assessment)) |
| Owner | Engineering coordinator (Claude Code). Owner review is needed for RD-01…RD-05. |
| Branch | `docs/architecture-reconciliation` from `develop` |
| Depends on | RF-00 (ACCEPTED), the LLM wiring repair (GC-0011) |
| Deliverables | [README.md](README.md) (active plan, phase register, naming, plan catalogue), [DECISIONS.md](DECISIONS.md) (decision log), root [SUPERVISOR.md](../../SUPERVISOR.md) (runtime advisory authority, draft), the `AGENTS.md` pointer (RD-07), and this record |
| Changes to code | None. No directory moves, deletions or contract changes. |

## 1. Lineage of instruction sources

| Source | Status line | Disposition |
| --- | --- | --- |
| `agents/REFACTOR-MASTER.md` (`id: RF-MASTER`, no revision) | `status: ready-for-agent` | Superseded |
| `agents/metacogna/MASTER_PROMPT.md` (`RF-MASTER` rev 0.7, from `REFACTOR-MASTER.md` v0.6) | — | Superseded |
| `agents/REFACTOR-MASTERv0.2.md` | "proposed execution standard, 2026-12-07" | Superseded by v0.3 |
| `agents/langgraph-design/LANGGRAPH.md` (= `ARCHITECTURE.md`, byte-identical) | "Proposed architecture standard" | Absorbed by v0.3; kept as the RF-06 requirements reference |
| `refactorv0.2/MASTER_PROMPT.md`, `BIFROST-INTEGRATION.md` (`USR-BIFROST-001`) | "proposed-awaiting-approval" | Parallel workstream; input to RF-04 |
| **`agents/MASTER_PROMPT_v0.3.md`** | "Final proposed execution brief for human approval" | **Active.** The owner instructed execution from Phase 00 on 2026-12-07. |

## 2. Ownership matrix (source → consumers)

| Responsibility | Authoritative owner | Contract | Store | Consumers |
| --- | --- | --- | --- | --- |
| Projects, phases, commands, G01–G05 gates | `server/runner.ts`, `server/gate.ts`, `src/workflow/machine.ts` | `src/workflow/contracts.ts`, `http-contracts.ts` | `SqliteStore` | `src/components/RuntimeWorkspace.tsx`; `api/src/workflow/http-gateway.ts` |
| Artifacts, lineage, evidence registration | `server/read-model.ts`, `server/evidence.ts`; engine schemas | `src/workflow/artifacts.ts`, `evidence.ts` | `SqliteStore` | Workbench; `api/` findings (read through the workflow server) |
| Stage documents and execution state | `server/stage-service.ts`, `stage-executor.ts`, `src/workflow/execution-reducer.ts` (ADR 0003) | `src/workflow/stage-http-contracts.ts` | `SqliteStageStore` | `src/research/stage-client.ts`, Studio components |
| LLM runs, events, instructions, traces | `server/llm-http.ts`, `llm-domain.ts`, `stage-model.ts`, `model-gateway.ts` (ADR 0006) | `src/workflow/llm-http-contracts.ts` (canonical, RD-00a) | `SqliteInvocationStore` (`llm_*`) | `src/research/llm-client.ts`, `llm-events.ts`; browser fixture API |
| Model catalogue and selection | `config/llm/*.yaml` → `server/llm-catalog.ts`, `model-provider.ts`, `server/llm/adapters.ts` | `src/llm/catalog.ts`, `ref.ts` | Per-principal preference | Settings picker; `/models` |
| Participants, consent, evidence segments, jobs, syntheses | `api/` (ADR 0004) | `api/openapi/external_openapi.yaml` (the root copy is a checked mirror) | `api/` SQLite ports | External clients |
| Methodology, sampling, deterministic evidence checks | `packages/research-engine` (ADR 0001/0005) | Engine Zod schemas | Files (engine) | Server, workbench, `api/` (`EvidenceId`) |

### Duplication to reconcile (input to RF-02 and RF-03)

| # | Duplication | Evidence | Target phase |
| --- | --- | --- | --- |
| D-1 | `api/` hand-copies workflow response schemas instead of importing `src/workflow` contracts | `api/src/workflow/http-gateway.ts:18-55`; `api/src/schemas/common.ts:59-80,112` | RF-02 (RD-08) |
| D-2 | Two model-configuration stacks: catalogue runtime vs `server/llm-config.ts` profiles (`LLM_CONFIG_PATH`, env) used by `model-gateway.ts` | `server/llm-config.ts:52-55`; `model-provider.ts:12` and `model-gateway.ts:20` both declare `ProviderEnvironment` | RF-03/RF-04 |
| D-3 | Two Anthropic call paths in the server: the SDK in `server/llm/adapters.ts` and raw `fetch` in `server/llm-adapters.ts` | `server/llm-adapters.ts:9` | RF-04 |
| D-4 | Two provider interfaces: `GenerationProvider` and `ModelAdapter` | `server/generation.ts:16`, `server/llm-provider-contracts.ts:56` | RF-03 (intelligence port) |
| D-5 | Route inventory drift in `docs/CONTRACTS.md` (missing `revision-targets`, `assistance`, `/contracts/lifecycle`) | `docs/CONTRACTS.md` route table | RF-02 |

### Legitimate separations (not duplication)

These are deliberate and stay as they are:

- the two byte-identical OpenAPI files (a documented checked mirror)
- snake_case API transport against camelCase domain models
- stage approvals separate from research gate reviews (ADR 0003)
- API participant consent separate from workflow protocol consent (ADR 0004)
- the API's `legacy_*_v1` tables
- one store per component

### ADR conformance gaps

| ADR | Gap | Evidence |
| --- | --- | --- |
| 0006 | `api/` still imports `@anthropic-ai/sdk` and accepts `ANTHROPIC_API_KEY`/`CLAUDE_MODEL`. Credentials should live only in the workflow deployment. The adapter is disabled in production, and API synthesis cannot run until the gateway migration is done. | `api/src/providers/claude.ts:3-4`; `api/src/config/env.ts:100-101` |
| 0005 | `api/` re-implements citation filtering and evaluation prompts that belong to the engine | `api/src/providers/claude.ts` |
| 0004 | `SqliteInvocationStore` is a synchronous concrete class with no asynchronous port. This is an inference: the ADR names only the workflow and stage stores. | `server/llm-sqlite-store.ts` |
| 0003 | The LLM event path crosses stores: the stage store writes `llm_*` rows | `server/stage-sqlite-store.ts` imports |

## 3. Conflict register

| # | Conflict | Resolution | Decision |
| --- | --- | --- | --- |
| C1 | Push and merge rules (`SUGGEST-SEQUENCE.md` and `refactorv0.2` against `AGENTS.md`, `CLAUDE.md` and v0.3) | `AGENTS.md`/v0.3 prevail: PRs to `develop`, no agent writes to `main` | RD-01 (owner to confirm); D7; branch protection |
| C2 | Python, Pydantic and PostgreSQL (metacogna, LangGraph docs) against TypeScript only (ADR 0003 D-5, v0.3) | TypeScript until an ADR approves otherwise | RD-02, **blocks RF-06 integration** |
| C3 | Bifrost as a separate deployment against ADR 0006's single in-server gateway | ADR 0006 prevails; Bifrost only as an adapter behind `model-gateway.ts` | RD-03, **blocks RF-04 integration** |
| C4 | LangSmith always on (v0.3, metacogna ADR-008) against off until approved (ADR 0006) | ADR 0006 prevails | RD-04 |
| C5 | Supervisor authorises (`03-graphs.md`, `02-authority.md`) against advisory only (v0.3, `metacogna/SUPERVISOR.md`) | Advisory only (root `SUPERVISOR.md`, draft) | RD-05 |
| C6 | Runtime agents against ADR 0003 "Not adopted: multiple runtime agents" | ADR 0003 prevails until superseded | RD-05, **blocks RF-07 and RF-09** |
| C7 | Phase-number collisions (BE/FE prefixes reused by two programmes; git-cleanup G1–G5 against runtime G01–G05) | Namespaced | RD-06 (adopted) |
| C8 | Two "active plans" (`AGENTS.md` against `CLAUDE.md`) | Split by purpose | RD-07 (adopted) |
| C9 | RF-MASTER references missing files (`REFACTOR-COMPARISON.md`, `tasks.json`, `INTEGRATION-STATE.md`, …) | RF-MASTER is superseded, so the dangling references lapse | Catalogue |
| C10 | `agents/ux-researcher/{CLAUDE,SUPERVISOR}.md` diverge from `.archive/active-plan/` copies | The archive copy prevails | Catalogue |
| C11 | `STATE.md` lists 8 lifecycle phases; `machine.ts` defines 10 | Code prevails; correct `STATE.md` in RF-02 | RF-02 |
| C12 | v0.3 mentions "the two scoped SUPERVISOR files", but three are live | Inventoried in root `SUPERVISOR.md` | — |
| C13 | git-cleanup D2 (canonical LLM contract) blocked correctness | **Resolved** with the wiring repair | RD-00a |

## 4. Recovered definitions (unchanged; no new meanings)

- **G01–G05:** `src/workflow/machine.ts:27`. Policy is in `.archive/active-plan/spec/hook-gates.md:19-23`: G01 authorised repo and pinned commit; G02 consent before collection, survey publication human-only; G03 falsifiable hypothesis, consequential thresholds human-only; G04 protocol and consent, external write-back human-only; G05 live instrumentation, consent and retention, replay off and post-POC. The negative cases sit next to them, and enforcement is in `server/gate.ts`.
- **PASS/HOLD/BLOCK:** `src/workflow/contracts.ts:118-124`. PASS applies to the evaluated action. HOLD preserves safe drafts and lists prerequisites. BLOCK denies the action.
- **Metacognition option B:** Reflective Self (`agents/metacogna/architecture/ADR-004-reflective-self.md`, Accepted 2026-12-07). It may read approved traces, score deterministically, run bounded diagnosis and record *provisional* self-model revisions and advisory recommendations. It may not authorise, run experiments, change prompts, models, tools or permissions, certify itself, deploy, or override the supervisor.

## Gate assessment

| RF-01 gate criterion | Status |
| --- | --- |
| Source/consumer ownership matrix | **Met** (§2) |
| Conflicts resolved or explicitly blocked | **Met.** C7, C8, C9, C10, C12 and C13 are resolved. C1–C6 are explicitly blocked on owner decisions RD-01…RD-05, and each names the phase it blocks. C11 is deferred to RF-02. |
| Current baseline and approved authority recorded | **Met.** RF-00 record; STATE verification (unit 176/176, Chrome 37 passed); authority in `AGENTS.md`, root `SUPERVISOR.md` and DECISIONS. |
| One active master plan, decision log, phase status, handoff | **Met** (README, DECISIONS, this record) |
| No bulk moves | **Met** |

## Next eligible phase

**RF-02 (Integrated data model and contracts)** becomes READY when the owner accepts this record. None of RD-01…RD-05 blocks RF-02. Its first inputs are D-1, D-5, C11 and RD-08. Independent fixture spikes for RF-04, RF-05 and RF-06 may start only after RF-02 is accepted.

## Rollback

Documentation only. Revert the PR.
