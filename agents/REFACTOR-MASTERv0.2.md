# Userly :: Refactor master plan

Status: proposed execution standard, 2026-12-07. Scope: preserve and evolve the existing TypeScript/Bun application, integrate Bifrost behind a stable port, refactor the site, and introduce deterministic LangGraph orchestration. This plan defines outcomes and acceptance gates; implementation decisions require inspection of the source. No repository changes have been made.

## Non-negotiable rules

- No accidental data loss, including source files, persisted records, original evidence, identifiers, relationships, document revisions, unknown fields, active runs and external transaction history. Respect authorized deletion and retention policies.
- Branch from current reviewed `develop`; target `develop` with each phase PR. No direct pushes, merges, force pushes or agent-initiated releases to `main`. Only a human-approved release PR from `develop` to `main` may promote production.
- Existing approved ADRs govern until explicitly superseded. Reuse working code and tests; no language or database migration without an approved ADR.
- One authoritative domain model, one logical owner per domain/command, one application intelligence port. Multiple adapters and physical stores may coexist where justified.
- Main LangGraph is deterministic: given validated state, explicit observations and policy version, routing and authorization are reproducible. Subgraphs and ordinary functions process data. LLM results are proposals, not authorization.
- Purpose-limited, consent-scoped public context; no private-life profiling, sensitive trait inference or speculative identity linking. Preserve fact/observation/inference distinctions. All LLM calls trace through LangSmith, with privacy controls.

## Source anchors and uncertainty

Supplied terminal output shows tracked deletions across branch switches, .gitignore modifications, and a Claude worktree with another session. Do not assume deletions were intentional or files are lost. The supplied three-level tree shows `api`, `server`, `packages/research-engine`, `src/workflow`, `src/research`, `config/llm`, multiple plan trees, extensive tests and six ADRs. The contents and ownership of repository files are not verified. The supplied prior LANGGRAPH.md was read; its dependency ordering is refined here to permit an independent Bifrost workstream after contracts, before live LLM graph integration. Existing G01–G05 definitions must be recovered; this plan's phase acceptance gates are separate from those runtime gates.

## Execution graph of the refactor

```mermaid
flowchart TD
 P0[00 Preserve and baseline] --> P1[01 Reconcile architecture]
 P1 --> P2[02 Integrated data model and contracts]
 P2 --> P3[03 Backend ownership and ports]
 P2 --> G[04 Gateway sandbox and contract tests]
 P2 --> U[05 UI design and fixture clients]
 P2 --> S[06 Graph fixture spike]
 P3 --> G2[04 Gateway application integration]
 G --> G2
 P3 --> U2[05 Frontend API integration]
 U --> U2
 P3 --> L[06 Deterministic graph integration]
 S --> L
 L --> C[07 Processing capability integration]
 G2 --> C
 C --> K[08 Knowledge and contextual intelligence]
 K --> M[09 Governed improvement]
 U2 --> R[10 System validation and release]
 M --> R
```

Independent spikes may run with fixtures after phase 02. Production wiring waits for applicable gates. UI completion does not block graph work. The recommended integration path is incremental, not an all-or-nothing migration.

## Phase 00 — Preserve and baseline

Branch: `chore/refactor-baseline` (only after a safe clean worktree from develop is available). Owner: release engineer / human repository owner.

- Inspect git status, index, deleted tracked files, branch ancestry, worktrees, local-only commits, untracked/ignored assets, and active sessions. Coordinate with the existing worktree owner. Do not reset, clean, force remove, bulk restore, stash across active worktrees or delete archives indiscriminately.
- Capture a secure recoverable snapshot of working changes, untracked content, local-only commits, relevant databases and external/in-flight workflow state. Preserve secrets outside Git; use consistent database backups and verify restoration. A Git branch alone cannot back up uncommitted or ignored data.
- Compare missing fixtures/plans and the metacognitive archive against historical commits and other worktrees. Record intentional vs accidental deletions and human disposition.
- Inventory existing commands from manifests, lockfiles and CI; run current build, type checks, unit, integration, browser, contract and eval suites. Record known failures rather than disabling tests.
- Configure human-approved protected main rules and PR/status requirements; protect develop for integration as appropriate.

Gate: recovery tested; deleted files accounted for; active worktrees safe; baseline commit, test results and data inventory recorded; no destructive changes.

## Phase 01 — Reconcile architecture and instruction ownership

Branch: `docs/architecture-reconciliation`. Depends on 00.

- Read `docs/CONTRACTS.md`, ADRs 0001–0006, `AGENTS.md`, `CLAUDE.md`, `agents/langgraph-design/*`, the two scoped SUPERVISOR files, `agents/REFACTOR-MASTER.md`, `agents/SUGGEST-SEQUENCE.md`, agent registry, `refactorv0.2/BIFROST-INTEGRATION.md`, plans and evaluation catalogs. Resolve conflict explicitly; preserve originals and cross-references.
- Inventory duplicate responsibilities across `api/src`, `server`, `packages/research-engine/src` and `src/workflow`. Distinguish actual duplication from legitimate transport/domain/view models. Build ownership map for API routes, commands, schemas, storage, processing and lifecycle.
- Create one active master plan, decision log, phase status and handoff record; catalogue superseded/archived plans with provenance. No bulk directory moves yet.
- Reconcile root agent instructions and scoped rules; one root SUPERVISOR.md describes runtime advisory authority, scoped policies reference it rather than conflict. Separate development agent coordinator from runtime supervisor.

Gate: source/consumer ownership matrix and conflicts resolved or explicitly blocked; current baseline and approved authority recorded.

## Phase 02 — Integrated data model and contracts (highest priority backend)

Branch: `feat/integrated-contracts`. Depends on 01.

- Inventory `docs/CONTRACTS.md`, `api/src/schemas`, `src/workflow/{contracts,http-contracts,llm-http-contracts,stage-http-contracts}.ts`, `server/{llm-domain,llm-provider-contracts,stage-model}.ts`, research-engine schemas and repositories, both OpenAPI files, `scripts/export-contracts.ts`, `api/scripts/check-contract.ts` and all persistence definitions.
- Prefer existing TypeScript interfaces plus runtime validators; select one authoritative versioned contract source based on ADRs. If Python is approved later, Pydantic boundary models must round-trip against the same schema and fixtures. Do not hand-maintain divergent cross-language contracts.
- Cover tenant/workspace/project/user/consent; intent/hypothesis/persona/research/evidence/claim/decision/artifact/revision; engineering/outcome/dependency; workflow run/event/command/checkpoint reference/integration transaction; intelligence request/result, evaluation and improvement proposal. Separate lifecycle, execution status, approval, evidence quality and staleness dimensions. Include preferences and profile revisions without duplicating existing users.
- Define stable IDs, scope, versions, timestamps, provenance, null/unknown semantics, relationships, compatibility, validation and errors. Separate domain entities, DTOs, provider payloads, UI read models and execution state. Define port contracts for domain read/write, capability, intelligence, integration, events, dependency and evaluation.
- Produce field-level mapping: source/schema/version, target, transformation, preserved raw reference, relationship mapping, disposition and owner. Quarantine unknown or invalid inputs with original content rather than discard them. Prove cardinality and field reconciliation, IDs/relationships, revisions and round trips on fixtures and safe representative data.
- Expand compatibility first; delay destructive contraction. Validate API/schema drift and event consumers; retain old readers/writers or approved transition until verified.

Gate: reviewed canonical schema and ownership, validated contract fixtures, compatibility and preservation report; zero unexplained losses or unresolved identity mappings; documented migration/rollback and verified restore. No new graph types before this gate.

## Phase 03 — Backend ownership and ports

Branch: `refactor/backend-boundaries`. Depends on 02.

- Reconcile `api/src/{routes,services,repositories,workflow,providers,container.ts}`, `server/{runner,stage-executor,stage-service,stage-transitions,store,sqlite-store,stage-sqlite-store,llm-sqlite-store}.ts`, and `packages/research-engine/src` against ADRs. API owns transport/auth, domain/application owns business policies, research engine processes bounded work, adapters own IO. Confirm actual owners before moving code.
- Establish one authoritative path for each command, event and persistence operation. Shared workflow logic remains accessible to frontend through contracts or pure shared functions; frontend is not authority. Reuse existing reducers, transitions, services and integration adapters.
- Add an orchestration port and preserve legacy implementation behind it. Add intelligence port independent of vendor and graph. Separate committed domain changes from delivery via durable event/outbox semantics where needed; idempotent commands and retries.
- Migrate incrementally with compatibility and observability. Do not retire old routes/storage until consumers and records reconcile.

Gate: existing API and research journeys still work; dependency/import boundaries tested; parity, tenant isolation, migration rollback and storage reconciliation pass.

## Phase 04 — Bifrost model gateway

Branch: `feat/model-gateway-bifrost`. Sandbox after 02; production integration after 03.

- Review ADR 0006, `server/model-gateway.ts`, `model-provider.ts`, `llm-adapters.ts`, `llm/adapters.ts`, `llm-catalog.ts`, `llm-config.ts`, `llm-task-registry.ts`, `llm-provider-contracts.ts`, `llm-stream.ts`, `config/llm/{models,providers}.yaml`, existing smoke/eval scripts and tests. Do not create a competing model gateway.
- Userly owns capability, tenant authorization, data scope, task schema, routing preference and constraints. Bifrost owns permitted provider transport, credential selection, model aliases/routing/fallback as supported by the pinned version. Existing Userly gateway becomes the stable facade/adapter boundary.
- Preserve current model selection UI semantics, stored preferences, task history, streaming and usage reporting. Model choice maps to an approved capability profile/route, not a node-specific SDK. Keep vendor credentials server-side; separate dev/staging/prod; test allowed hosts, logging/redaction, quota, retries, deadlines and streaming fallback semantics. Avoid retry multiplication and duplicate actions.
- Bring LangSmith tracing to every LLM call from this phase, including non-graph callers. Correlate task, run, trace, tenant-safe references, resolved provider/model, configuration and output schema. Use approved redaction/retention. Test fixtures offline, opt-in live smoke in staging.
- Select a small supported provider set, test structured output and tool/stream compatibility, timeouts, rate limits, disallowed routes, invalid output and fallback. Pin gateway version; test configuration migration before upgrade. Gateway outage does not stop deterministic workflows.

Gate: existing LLM API behavior and preferences preserved; model switching without caller changes; actual route visible in telemetry; no unauthorized provider paths; passing contract, streaming, fault and evaluation tests. Rollback to previous verified adapter without loss of task state.

## Phase 05 — Frontend and site refactor

Branch: `refactor/frontend-contracts` (split into focused PRs). Fixture work after 02; live integration after 03 and gateway for model-specific paths.

- Inventory `src/App.tsx`, routes/navigation, `src/components`, `src/research` clients, `src/llm`, `src/workflow`, styles, design plans and browser specs. Preserve existing routes/features and drafts; capture behavior baseline for ProjectWorkspace, RuntimeWorkspace, StudyWorkspace, ImpactTrace, ChangePropagation, DependencyGraph and ModelSettings.
- Align API clients, typed read models, server-state handling, validation, error and loading states to canonical contracts. No duplicate authoritative workflow state in the browser. Separate API state, view state, local draft and event stream.
- Refactor shell/navigation, accessible design tokens and shared components; preserve established low-density interface and evidence honesty. Wire progress, run controls, model availability and evidence revision UI to stable backend contracts. Use mock/fixture providers while graph work continues.
- Keep existing browser journeys and route compatibility; improve accessibility and performance without deleting features or unsupported-evidence labels.

Gate: build/typecheck/browser regression, keyboard/accessibility, stream reconnect, empty/error/stale states, model choice and draft preservation. UI does not require LangGraph SDK or provider credentials.

## Phase 06 — Initialise deterministic LangGraph

Branch: `feat/langgraph-runtime`. Fixture spike after 02; integration after 03. Prefer TypeScript LangGraph within existing runtime ownership unless approved ADR establishes Python service need. Verify Bun/Node compatibility and lock versions; no hidden second backend.

- Read approved LANGGRAPH.md, G01–G05 definitions, existing state/runner/gate/reducer implementations. Map behavior before replacing anything. Define bounded graph state with run/thread ID, scope, contract/graph/policy versions, explicit input references, outcomes and errors. Canonical knowledge remains outside checkpoints.
- Create parent graph that validates activation, authorizes, selects capabilities by deterministic policy, dispatches, validates outcome, commits via ports and publishes committed events; handles pause/resume, cancellation and failure. No LLM edges or provider SDKs. Hybrid activation by user and committed domain events.
- Initial graph uses fixtures or existing deterministic functions; validate parity with legacy runtime. Persist checkpoints and recover in-flight state; keep old runs pinned to compatible runtime or migrate with verified mapping. Idempotency and transactional consistency are separate from checkpoints.
- Graph event and run read-model contracts stay stable for UI. Enable graph runtime behind approved per-run routing; no simultaneous real writes by legacy and graph shadow runs.

Gate: repeatable routing for identical explicit inputs, G01–G05 behavior parity, zero LLM calls in deterministic journey, checkpoint/restart/interrupt/cancel/retry and no duplicate external effects, fallback to legacy for new runs; existing runs safe.

## Phase 07 — Attach processing capabilities

Branch: `feat/langgraph-processing`. Depends on 06; LLM-enabled capability production use also depends on 04.

- Inventory existing functions first. Register capability purpose, version, typed I/O, dependencies, pre/postconditions, side effects, failure modes, budgets, evaluation. Use ordinary function nodes when sufficient; nested StateGraph only for meaningful multi-step orchestration. No fixed quota of agents/subgraphs.
- First vertical journey: intent/hypothesis -> research fixture or authorized sources -> normalized evidence -> synthesis if required -> decision proposal -> governance -> revision. Parallel independent tasks with explicit reducers preserving all findings and conflicts. Integrate approved external services through existing adapters.
- Wire scoped runtime Supervisor only for ambiguity/conflicts/exceptional planning; root SUPERVISOR.md defines what it may propose. Main graph decides under deterministic policy; all LLM operations use the intelligence port and LangSmith.

Gate: one complete vertical journey and fault/recovery tests, trace coverage, deterministic-only alternative, contract parity, no duplicate writes, no provider-specific node dependencies. Then expand existing specialist catalogue incrementally.

## Phase 08 — Knowledge propagation and contextual intelligence

Branch: `feat/product-intelligence-propagation` and separate `feat/contextual-intelligence`. Depends on 07; privacy gate before live public collection.

- Reuse `src/workflow/{propagation,staleness,evidence,documents}.ts`, `server/{evidence,stage-documents}.ts`, `ImpactTrace`, `ChangePropagation`, and existing research-engine behavior after inspecting ownership. Knowledge dependency graph is separate from execution graph.
- Committed evidence/claim updates trigger bounded dependency impact, stale markers, targeted re-evaluation and versioned artifact proposals. Preserve old versions, contradicting evidence, reason and uncertainty. Deduplication, cycle bounds, concurrency/version checks and external delivery reconciliation.
- Contextual intelligence: consent and source validation, parallel Technical/Professional/Product collection from user-verified public sources, deterministic normalization and provenance, optional LLM synthesis, user review and canonical profile revision. No disconnected profile database or sensitive inference. Allow correction, deletion and opt-out.

Gate: downstream evidence backfills upstream documents without erasing old versions; no unsupported causality, no unauthorized enrichment, no cycles or cross-tenant leaks.

## Phase 09 — Metacognition and continuous improvement

Branch: `feat/governed-agent-improvement`. Depends on 07; knowledge-specific evaluation after 08.

- Keep runtime Supervisor, Metacognitive Agent (epistemic challenge) and Continuous Improvement capability (quality/performance) distinct. Reconcile `agents/metacogna` and registry. Preserve existing approved self-authority option B; recover exact semantics before activation.
- Use `evals/llm`, 25 state-management evaluation specifications, existing research-engine evals, LangSmith traces and user feedback. Establish deterministic evaluators and human-reviewed LLM judges; version dataset, rubric, prompt/model/policy. Compare baseline, proposed behavior, cost, latency, quality, regression and safety. No self-promotion of production changes.

Gate: improvement proposal reviewed, regression tested, bounded, reversible; existing behavior preserved or explicit approved change. LangSmith trace redaction and access controls verified.

## Phase 10 — Integrated verification and release

Branch: `release/userly-refactor-validation` from develop for fixes only; release PR from develop to main requires explicit human approval. Depends on all required gates.

- Run full build, typecheck, lint as configured, contract/API, migration/restoration, unit, integration, browser, security, offline LLM eval, staging opt-in live provider and restart/fault suites. Keep required checks meaningful, no skipped required job pretending to validate.
- Produce old/new feature parity, field/record/relation reconciliation, runtime ownership and dependency boundary report, performance budgets, approved exceptions, migration/cutover plan and rollback rehearsal. Monitor actual rollout; no destructive schema contraction until verified, explicitly approved and retention-safe.
- All phase PRs target develop; human approval is required to promote to main. No phase agent may merge/push main or bypass protection.

Gate: human release decision backed by evidence; verified rollback, no unaccounted data loss, zero unresolved critical security or correctness issues.

## Branch and agent execution model

Use short-lived branches from latest accepted develop, one clean dedicated worktree per active branch, narrowly scoped changes, no shared write ownership. Reserve shared contracts/lockfiles/migrations for coordinated PRs. Merge reviewed PRs to develop, then branch from updated develop for dependent phases. A branch name in this document is a proposal; reconcile existing `feat/refactor` and active worktree before use. Never force-remove active worktrees. CI gates: unique required build/typecheck, contracts, unit/integration, browser, security, migration/reconciliation and appropriate offline evaluation checks; live provider tests gated in staging. Protect main: PR review, required checks, resolved conversations, no force pushes/deletions or bypass, restricted human release authority where supported. Protect develop with PR/checks; no direct shared writes by agents. Settings are not applied by this plan.

## Documentation and rules

Keep root AGENTS.md and CLAUDE.md as development entry points; root SUPERVISOR.md describes runtime advisory authority. Reconcile existing scoped SUPERVISORs, do not erase them. Authoritative architectural ADRs remain under docs/adr. One active refactor master and phase register; archived specs retain lineage and links. `.claude/rules/architecture.md`, `data-preservation.md`, `git-governance.md`, `intelligence.md`, `testing.md` are proposed logical rule files, not a mandate to duplicate existing rules. Existing instructions prevail until reconciled. Runtime governance must be enforced in code, not merely Markdown.

## Per-phase handoff (mandatory)

Record phase/owner/branch/base commit, scope and paths, dependencies, canonical contract/ADR references, changed files and migrations, preserved records and compatibility evidence, test commands/results including known failures, remaining risks, rollback, next eligible phase, explicit approvals. Use states BLOCKED, READY, ACTIVE, REVIEW, ACCEPTED; do not mark ACCEPTED without evidence. The coordinator assigns work and detects blockers; it is not the runtime Supervisor.

## Official references

- GitHub branch protection: https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- Bifrost: https://docs.getbifrost.ai/overview
- LangGraph TS subgraphs: https://docs.langchain.com/oss/javascript/langgraph/use-subgraphs
- LangGraph TS persistence: https://docs.langchain.com/oss/javascript/langgraph/persistence
- LangSmith evaluation: https://docs.langchain.com/langsmith/evaluation-types

Decisions requiring confirmation: authoritative owner for existing API/runtime and contracts; actual G01–G05 and option B meaning; canonical schema and validation library; gateway version and supported routes; deployment runtime/checkpointer; final directory layout. No source code, GitHub settings or database migrations have been changed or tested by this plan.
