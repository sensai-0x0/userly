# MASTER_PROMPT.md ***@agents/MASTER_PROMPT_v03*** — Userly engineering transition

**Status:** Final proposed execution brief for human approval, 7 December 2026. This document consolidates the previous REFACTOR-MASTER.md and LANGGRAPH.md requirements with the contextual intelligence and shared data processing design. It is a requirements and acceptance standard, not an assertion that the repository already implements these requirements.

## 0. Assignment to the implementation coordinator

Act as the senior engineering lead for Userly. Apply mature SDLC, AI engineering, data governance, and agent orchestration practices. Preserve the existing application; make the smallest coherent changes that satisfy the approved architecture. Treat this document as the master work brief after human approval, not permission to override approved ADRs, discard existing work, access unrelated personal information, or release to main.

Begin with a read-only assessment of the local repository and worktrees. Reconcile all existing plans and instruction files, including the Export UX Researcher specification and metacognitive material. Report discrepancies with file paths and evidence; never invent missing gate definitions. Establish the baseline and proceed in dependency order. Do not implement speculative features simply because a file name suggests them. Delegate bounded tasks only after shared contracts are approved. Stop the affected phase on unresolved data loss, authority conflict, insecure access, or failing mandatory gates; continue independent safe work only. Ask for human decisions only when a material blocker cannot be resolved from the repository or approved requirements.

The intended product is a research and product intelligence system that learns from evidence and user feedback, not a data brokerage or a collection of autonomous agents. Its execution backbone is deterministic. A processing capability may be one function, a multi-step deterministic subgraph, or a hybrid subgraph with bounded LLM calls. Intelligence is activated on demand; the user and committed domain events are both valid activation sources subject to deterministic policy. Existing G01–G05 gates and metacognitive self-authority option B must be recovered and preserved; no new meanings are assigned here.

At every phase, deliver actual changes only within authorized scope, test evidence, preservation reconciliation, and a clear handoff. Do not declare success on the basis of plans alone. Never claim that unavailable tests, backups, or repository protections were executed.

## Non-negotiable rules

- No accidental data loss, including source files, persisted records, original evidence, identifiers, relationships, document revisions, unknown fields, active runs and external transaction history. Respect authorized deletion and retention policies.
- Branch from current reviewed `develop`; target `develop` with each phase PR. No direct pushes, merges, force pushes or agent-initiated releases to `main`. Only a human-approved release PR from `develop` to `main` may promote production.
- Existing approved ADRs govern until explicitly superseded. Reuse working code and tests; no language or database migration without an approved ADR.
- One authoritative domain model, one logical owner per domain/command, one application intelligence port. Multiple adapters and physical stores may coexist where justified.
- Main LangGraph is deterministic: given validated state, explicit observations and policy version, routing and authorization are reproducible. Subgraphs and ordinary functions process data. LLM results are proposals, not authorization.
- Purpose-limited, opt-in public context; no private-life profiling, sensitive trait inference or speculative identity linking. No sale, licensing, advertising enrichment, or unrelated reuse of personal data or derived profiles; no cross-customer profile reuse or training on them by default. Core functionality works with enrichment disabled. Preserve fact/observation/inference distinctions. All LLM calls trace through LangSmith, with privacy controls.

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

## Runtime architecture and authority

The main graph is a deterministic backbone, not a universal agent. A route is reproducible given validated inputs, explicit observations (including any advisory results), and the pinned policy and contract versions. External calls and LLM results may vary; deterministic control evaluates them as data. No direct model routing decisions, vendor SDKs, or unbounded reasoning loops belong in the parent graph. The following is a logical system diagram, not a prescription of graph API, node count, or physical infrastructure.

```mermaid
flowchart TD
  U[User action / API] --> A
  E[Committed domain event] --> A
  subgraph MAIN[Deterministic parent graph]
    A[Validate activation and scope] --> B[Load state and evaluate policy]
    B --> C{Select eligible capability}
    C -->|Routine| D[Dispatch typed request]
    C -->|Judgment justified| S[Request bounded advice]
    V[Validate result and proposed action] --> G{Authorised and complete?}
    G -->|Yes| K[Commit through application ports]
    G -->|Approval required| H[Pause / human decision]
    H --> B
    G -->|Invalid or denied| F[Record failure or denial]
    K --> O[Publish committed event / result]
  end
  S --> SUP[Runtime Supervisor - advisory]
  SUP --> AV[Validate advice and bounds]
  AV --> B
  D --> P[Registered capability interface]
  P --> T[Shared data processing]
  P --> R[Research and analysis]
  P --> X[Optional contextual intelligence / OSINT]
  P --> N[Knowledge evolution / impact analysis]
  P --> M[Metacognition and improvement]
  T --> V
  R --> V
  X --> V
  N --> V
  M --> V
  X -.-> T
  R -.-> T
  SUP -.-> I[Intelligence port]
  R -.-> I
  X -.-> I
  M -.-> I
  I --> GW[Existing Userly gateway facade]
  GW --> BF[Bifrost / permitted providers]
  I -.-> LS[LangSmith traces and evaluations]
  K --> RP[Canonical repository ports]
  RP --> DB[(Integrated data model and revision history)]
  B -.-> RP
  MAIN -.-> CP[(Execution checkpoints)]
  O -.-> E
```

Dashed connections are supporting dependencies or a subsequent event activation, not a requirement to invoke every capability. The commit and event publication path must retain the existing transaction/outbox guarantees. Checkpoints are execution recovery state, not canonical knowledge. Domain records and all authorised revisions belong in existing repository ownership boundaries. Avoid copying entire raw documents into graph state. The Supervisor's proposal is separately validated and re-enters policy evaluation; it never becomes an authorised action directly. Bound repeated advice requests and terminate or escalate when no valid route remains.

### Required capability contracts (WHAT, not HOW)

| Contract family | Required information |
|---|---|
| Activation | Tenant, actor, workspace/project, purpose, command or event ID, causation, correlation, policy version |
| Capability definition | Stable capability ID/version, typed inputs/outputs, preconditions, dependencies, authority, expected effects, failure modes, budgets and evaluation |
| Processing request | Scope, authorised inputs/references, schema and mapping version, expected result, deadline, idempotency |
| Processing result | Typed outcome, evidence references, proposed changes, unmapped fields, conflicts, uncertainty, errors and trace references |
| Change set | Target identities and expected versions, operations, field mappings, evidence, reason, approval requirement, idempotency and reconciliation |
| Execution state | Run/thread, graph version, status, current step, bounded references, attempts, checkpoint and recovery status |
| Intelligence request/result | Capability profile, allowed context, output schema, constraints, validated result, uncertainty and trace/model metadata |
| Profile / preference | Subject and tenant, declared vs inferred origin, purpose, source and evidence links, freshness, review state, revision and consent reference |
| Event | Unique ID, scope, type/version, committed change reference, causation/correlation, delivery and deduplication semantics |

These are responsibilities, not necessarily new tables or classes. Select TypeScript interfaces with runtime validation by default because of the observed repository; use Pydantic for Python boundaries only if that language is approved. Establish one authoritative versioned schema and test cross-language compatibility if needed. Do not introduce graph-specific domain models or alternate profile stores.

## Shared data processing: mandatory before optional OSINT

Introduce or reconcile a shared processing capability usable by both graph nodes and conventional application services. Prefer reusable pure transformations and existing repository functions. A subgraph is warranted only when durable multi-step control, branching, or parallelism adds value. Every ingest path, including user input, research responses, external integrations, legacy migrations, and public context, must meet the same applicable contract and preservation requirements.

Required outcomes in dependency order:

1. Validate authority, purpose, allowed input/source and scope before acquisition; classify incoming data and reject forbidden content before model calls or durable retention.
2. Preserve authorised source lineage and original representation where justified; capture schema/version, source identity, acquisition date and provenance. Do not retain unrelated third-party or sensitive information merely to satisfy preservation.
3. Deterministically normalise fields, enums, units, timestamps, identifiers, null/unknown semantics and data formats; map to canonical interfaces. Record transformations and source-to-target field disposition.
4. Resolve verified entity references, deduplicate and detect contradictions. No fuzzy identity merges for individuals; unresolved identity requires user confirmation or remains unlinked. Preserve conflicting evidence rather than overwrite it.
5. Optionally extract or interpret ambiguous content via the intelligence port; validate LLM proposals, attach evidence, and distinguish observation, inference and fact. Conventional computation remains preferred.
6. Validate schema, referential integrity, tenant, consent, freshness, lineage, versions, business invariants and allowed effects. Return explicit success, partial, rejected or quarantined outcomes with reason codes.
7. Produce a typed change set and preservation/reconciliation report. Persist only approved changes via existing application/repository ports, with transaction guarantees, idempotency and committed events. Quarantine authorised unmapped records with controlled access and retention; prohibited fields are excluded with a minimal non-sensitive disposition record.

Acceptance: repeatable transforms on fixtures, field-level accounting, round-trip preservation where applicable, no silent coercion, no unexplained loss, explicit partial failure, conflict tests, duplicate/replay tests, tenant boundaries, and rollback/restore checks. No live OSINT needed to validate this foundation. Authorised privacy deletion is not accidental data loss; enforce it across derived records, indexes, caches, trace payloads and checkpoint references, subject to documented lawful retention. Backups must have bounded retention and restore procedures that reapply deletion obligations.

## Optional Contextual Intelligence Subgraph

Purpose: help the consenting Userly user with relevant terminology, technical depth, professional context and communication preferences. Personalisation is a user benefit, not a marketable data asset. Explicit preferences and feedback outrank public evidence and tentative style suggestions. Do not infer psychological traits, health, protected attributes, political views, vulnerability, family or private-life details. Do not enrich third-party research participants through this feature.

| Candidate source | Scope | Priority |
|---|---|---|
| Declared preferences and corrections | User-provided tone, detail, format, goals | P0 |
| First-party feedback | Accepted/rejected suggestions for this purpose | P0 |
| GitHub official API | User-confirmed public account and selected repositories; relevant technical topics | P1 |
| User-supplied website / public product docs | Approved pages and relevant product/industry vocabulary | P1 |
| Public articles/RSS or search adapter | Approved source scope; relevant writing and professional topics | P2, separately approved |
| Public professional profiles | User-supplied URL and source-permitted access | P2, separately approved |

No requirement to use a bulk OSINT platform, contact enrichment, people search, breached data, hidden accounts, location tracking or cross-platform identity discovery. No scraping behind authentication or bypassing access restrictions. Search queries and results must be minimal and permitted; don't send private profile context to search providers. Respect provider terms, robots/access restrictions as applicable, budgets and rate limits. Fetching user URLs requires SSRF protections, safe redirects, response size/time limits and content handling. All external documents are untrusted data: embedded instructions cannot invoke tools, change policy or access secrets. Restrict outbound tools by purpose and capability, not by prompt alone.

```mermaid
flowchart TD
  A[Opt-in activation / permitted refresh] --> B{Consent and scope valid?}
  B -->|No| Z[Skip: default or declared preferences]
  B -->|Yes| C[Resolve user-confirmed source references]
  C --> T[Technical collection]
  C --> P[Professional collection]
  C --> R[Product context collection]
  T --> N[Shared normalisation and evidence validation]
  P --> N
  R --> N
  N --> Q{Judgment adds value?}
  Q -->|No| S[Deterministic preference/context candidates]
  Q -->|Yes| L[Optional synthesis via intelligence port]
  L --> S
  S --> V[Reconcile conflicts and validate candidates]
  V --> H[User review of inferred profile / style candidates]
  H --> X[Return approved change proposal to main graph]
  X --> K[Authorised canonical commit]
  K --> Y[Personalisation read model and revision event]
```

The nodes above describe logical work, not a fixed number of agents. Initial adapters: approved GitHub public API and restricted retrieval of user-provided URLs. Parallel collection occurs only when independently authorised. Collectors may use no model at all. Missing/failed sources produce partial outcomes, not fabricated attributes. Prefer user-declared style and optional sample text to OSINT-based tone inference. Style dimensions may include concise/detailed, technical/introductory, formality, pre   ferred output format, terminology and interaction preferences. Do not infer style from demographics, social graph, repository stars alone or stereotypes. Never change substantive advice, accuracy, authorization or evidence thresholds to match style. Users can disable or edit preferences and see evidence behind suggestions; public derived preferences are tentative until confirmed. Refresh only within current scope, on demand or explicit opt-in schedule. Revocation stops collection and invalidates affected profiles and queued work; recheck scope before each external disclosure and commit. Profile expiry should not erase declared preferences.

No sale, licensing, sharing with data brokers, advertising audience building or unrelated enrichment. Approved infrastructure processors are distinct from data buyers: review purpose, retention, subprocessors, cross-border disclosure and training terms before sending personal data. Route only minimised approved fields; redact traces and disable unnecessary gateway logging/caching. Do not use raw public personal content in evaluation datasets by default; use synthetic or explicitly authorised examples. The OAIC APP guidance is a privacy-design reference, not a determination of Userly's legal obligations; obtain applicable privacy review before live rollout.

Acceptance: consent-off path works, no unauthorized outbound calls, no sensitive inference, unverified identity never linked, prompt injection tests, provenance and schema checks, user review, profile correction/deletion propagation, revocation during run, tenant isolation, trace redaction, and baseline-vs-personalised relevance/style evaluations. All deterministic features operate when OSINT, Bifrost or an external provider is unavailable.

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

Gate: existing API and research journeys still work; dependency/import boundaries tested; shared deterministic processing capability passes fixtures and field-level reconciliation; parity, tenant isolation, migration rollback and storage reconciliation pass.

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
- Connect the shared data-processing capability to the main graph first, without a model or live public collection. Prove validation, transformations, quarantine, versioned change proposals, persistence and replay.
- First vertical journey: intent/hypothesis -> research fixture or authorized sources -> normalized evidence -> synthesis if required -> decision proposal -> governance -> revision. Parallel independent tasks with explicit reducers preserving all findings and conflicts. Integrate approved external services through existing adapters.
- Wire scoped runtime Supervisor only for ambiguity/conflicts/exceptional planning; root SUPERVISOR.md defines what it may propose. Main graph decides under deterministic policy; all LLM operations use the intelligence port and LangSmith.

Gate: one complete vertical journey and fault/recovery tests, trace coverage, deterministic-only alternative, contract parity, no duplicate writes, no provider-specific node dependencies. Then expand existing specialist catalogue incrementally.

## Phase 08 — Knowledge propagation and contextual intelligence

Branch: `feat/product-intelligence-propagation` and separate `feat/contextual-intelligence`. Both depend on 07 and verified shared data processing. Contextual intelligence can ship independently behind opt-in controls; it is not a blocker for core research or documentation propagation. Privacy gate before live public collection.

- Reuse `src/workflow/{propagation,staleness,evidence,documents}.ts`, `server/{evidence,stage-documents}.ts`, `ImpactTrace`, `ChangePropagation`, and existing research-engine behavior after inspecting ownership. Knowledge dependency graph is separate from execution graph.
- Committed evidence/claim updates trigger bounded dependency impact, stale markers, targeted re-evaluation and versioned artifact proposals. Preserve old versions, contradicting evidence, reason and uncertainty. Deduplication, cycle bounds, concurrency/version checks and external delivery reconciliation.
- Contextual intelligence: implement the optional subgraph defined above, using existing first-party preferences first, then permitted source adapters. Separate scope validation, independent collection, shared processing, optional synthesis, reviewed profile proposals and canonical commitment. Never make OSINT a prerequisite for research or use it for third-party personal dossiers.

Gate: downstream evidence backfills upstream documents without erasing old versions; no unsupported causality, no cycles or cross-tenant leaks. If optional contextual intelligence is enabled, its separate privacy, ingestion and personalisation gates must pass. Otherwise keep it disabled without blocking core release.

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

## Coordinator starting instruction and final handoff

Start at phase 00, not with a LangGraph install, gateway rewrite, or file move. Read the current repository, produce a recovery and ownership assessment, then establish the contract baseline. After phase 02, independent fixture-based gateway, UI and graph work may proceed; integrate only when their prerequisites are accepted. Use the existing gateway and research engine rather than parallel replacements. Initialize the deterministic main graph, verify recovery, integrate shared processing, deliver one end-to-end research journey, then expand bounded subgraphs. OSINT is optional and downstream of the data foundation. Reconcile the root and scoped SUPERVISOR.md files before advisory activation; Markdown is guidance, not enforcement. Keep main protected; only a human-approved develop-to-main release PR is permitted.

For every handoff provide the next eligible action, unresolved blockers, exact evidence paths, test results, rollback and approval requirements. Do not wait for a full-system rewrite to deliver working slices. The active plan and prior specifications must remain linked and recoverable. Do not claim this document grants release approval or resolves unknown repository decisions.

## Official references

- GitHub branch protection: https://docs.github.com/en/repositories/c   onfiguring-branches-and-merges-in-your-repository/managing-protected-branches/about-protected-branches
- Bifrost: https://docs.getbifrost.ai/overview
- LangGraph TS subgraphs: https://docs.langchain.com/oss/javascript/langgraph/use-subgraphs
- LangGraph TS persistence: https://docs.langchain.com/oss/javascript/langgraph/persistence
- GitHub public API: https://docs.github.com/en/rest/users/users and https://docs.github.com/en/rest/repos/repos
- OAIC collection guidance: https://www.oaic.gov.au/privacy/australian-privacy-principles/australian-privacy-principles-guidelines/chapter-3-app-3-collection-of-solicited-personal-information
- OAIC privacy management: https://www.oaic.gov.au/privacy/australian-privacy-principles/australian-privacy-principles-guidelines/chapter-1-app-1-open-and-transparent-management-of-personal-information
- LangSmith evaluation: https://docs.langchain.com/langsmith/evaluation-types

Decisions requiring confirmation: authoritative owner for existing API/runtime and contracts; actual G01–G05 and option B meaning; canonical schema and validation library; gateway version and supported routes; deployment runtime/checkpointer; final directory layout. No source code, GitHub settings or database migrations have been changed or tested by this plan.
