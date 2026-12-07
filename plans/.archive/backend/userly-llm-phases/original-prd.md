# Userly LLM Integration — Product Requirements Document

**Status:** Proposed | **Scope:** LLM subsystem | **Runtime:** TypeScript/Bun | **Owner:** Engineering supervisor

## 1. Purpose

Enable Userly to deliver contextual research assistance, structured research outputs and progressive artifact generation through a secure, observable, provider-independent LLM integration. Userly owns methodology; the model supplies intelligence; deterministic application services retain execution authority.

## 2. Objectives and scope

- One authoritative model invocation pathway shared by active backend consumers.
- Anthropic as initial live provider; deterministic mock provider for development and CI.
- Task-based model routing, validated configuration, contextual instructions, structured outputs, streaming, cancellation and recoverable execution.
- Evidence provenance, human approval, tenant isolation, cost controls and reproducible evaluations.
- Preserve existing contracts, research engine and four execution states: INACTIVE, ACTIVE, FINISHED, ERROR.

**Non-goals:** frontend redesign, replacement of the research engine, a second workflow authority, mandatory LangGraph adoption, new database infrastructure, autonomous publication of findings, or broad integration-provider rewrites. OpenRouter, OpenAI and Ollama are optional extensions after the core passes its gates.

## 3. Users and outcomes

| Actor | Outcome |
|---|---|
| Researcher | Receive relevant assistance and editable, evidence-backed outputs without repeatedly supplying known context. |
| Research supervisor | Review generated findings, provenance and approval requirements. |
| Operator | Configure models, inspect health and usage, diagnose failures without exposing secrets. |
| Developer | Test deterministic behaviour and change providers without rewriting research workflows. |

## 4. Architecture and ownership

```mermaid
flowchart TD
 UI[React Studio] --> API[Authorised application API]
 API --> EX[Existing stage executor]
 EX --> RE[Research engine: task and context]
 RE --> GW[Single model gateway]
 GW --> A[Anthropic]
 GW --> M[Mock provider]
 GW -. optional .-> O[Other approved providers]
 GW --> V[Usage and tracing]
 RE --> S[Validated artifacts and evidence]
 EX --> DB[Existing state and persistence]
```

| Existing location | Required responsibility |
|---|---|
| `server/model-provider.ts` | Inspect and extend existing provider boundary; avoid parallel implementations. |
| `server/generation.ts`, `server/assistance.ts` | Generation and interactive assistance entry points. |
| `server/stage-executor.ts`, `stage-service.ts`, `stage-transitions.ts` | Authoritative execution and legal transitions. |
| `api/src/providers/`, `config/`, `container.ts` | Reconcile active API consumers and dependency injection. |
| `packages/research-engine/` | Research tasks, methodology, context and output requirements. |
| `src/workflow/` | Existing domain contracts and behaviour; extract shared modules only if needed. |
| `src/research/runtime-client.ts`, `stage-client.ts` | Typed browser transport; never provider credentials. |
| `tests/`, `evals/`, `packages/research-engine/evals/` | Regression tests and intelligence evaluations. |

**Conditional structure:** introduce `packages/llm-gateway/` only if multiple active backend consumers justify extraction. Otherwise extend the existing authoritative provider module. Do not edit `dist/`. Reconcile root and API OpenAPI copies through the existing contract export process.

## 5. Functional requirements

| ID | Requirement | Priority |
|---|---|---|
| FR-01 | Validated environment-specific configuration and secret injection | P0 |
| FR-02 | Single provider-neutral invocation interface, Anthropic and mock adapters | P0 |
| FR-03 | Task registry and capability-aware model profiles | P0 |
| FR-04 | Stage-aware context assembly with token budgeting and provenance | P0 |
| FR-05 | Schema-validated structured outputs; reject invalid results | P0 |
| FR-06 | Deterministic lifecycle and approval gates | P0 |
| FR-07 | Typed streaming, cancellation and durable run status | P0 |
| FR-08 | Bounded retries, checkpoints and recoverable failures | P0 |
| FR-09 | Authorisation, isolation, privacy and prompt injection controls | P0 |
| FR-10 | Usage, budgets, health and trace correlation | P0 |
| FR-11 | Deterministic tests and controlled live evaluations | P0 |
| FR-12 | Contextual refinement and queued follow-up instructions | P1 |
| FR-13 | Restricted intelligence settings and provider diagnostics | P1 |
| FR-14 | Additional approved providers and policy-controlled fallback | P2 |

P0 blocks production release; P1 improves commercial completeness; P2 is optional. All requirements start UNVERIFIED until inspected.

## 6. Configuration contract

Keep committed non-secret defaults separate from runtime credentials. Proposed configuration location: `config/llm/` or the existing authoritative configuration directory, not both. Use `.env.example` as a template and gitignored local secrets; production uses injected secrets. Resolve configuration in the order: safe defaults, shared configuration, environment configuration, explicit validated overrides. Resolve paths independently of the process working directory.

| Setting | Purpose |
|---|---|
| `APP_ENV`, `LLM_ENABLED`, `LLM_CONFIG_PATH` | Environment and feature selection |
| `ANTHROPIC_API_KEY` | Server-only provider credential |
| `ANTHROPIC_FAST_MODEL`, `ANTHROPIC_DEFAULT_MODEL`, `ANTHROPIC_REASONING_MODEL` | Explicit deployment-approved model IDs |
| `LLM_TIMEOUT_MS`, `LLM_MAX_RETRIES`, `LLM_MAX_CONCURRENT_REQUESTS` | Operational limits |
| `LLM_DAILY_BUDGET_USD` | Budget ceiling with defined scope and accounting |
| `LANGSMITH_TRACING`, `LANGSMITH_API_KEY`, `LANGSMITH_PROJECT` | Optional privacy-filtered intelligence tracing |

Names are proposed and must be reconciled with existing configuration. No secrets in `VITE_*`, client bundles, logs or API responses. Disabled integrations must not require credentials. Enabled but misconfigured providers must fail readiness clearly. Mock mode must never silently substitute for live production intelligence.

### Task routing

| Task | Profile | Output |
|---|---|---|
| Intent classification, extraction | fast | Structured |
| Questions, surveys, interview synthesis | balanced | Structured |
| Research planning, evidence synthesis, contradictions | reasoning | Structured artifact |
| Interactive assistance | balanced | Stream |
| Sensitive local processing | local (optional) | Structured |

Profiles declare model ID, provider, capabilities, output limits, timeout and data policy. No automatic cross-provider fallback without explicit approval and equivalent privacy/capability constraints.

## 7. Execution and data contracts

Canonical request fields: tenant/project/run/task/stage identifiers, authorised actor, context references, prompt version, output schema version, model profile, idempotency key and deadline. Canonical result fields: run ID, validated output or typed failure, evidence references, provider/model identity, usage, finish reason and trace ID. Derive tenant and actor from authenticated server context rather than trusting client input.

- INACTIVE: prerequisites and context preparation; no unauthorised invocation.
- ACTIVE: execute authorised task, stream events and persist recoverable progress.
- FINISHED: validated result persisted; approval remains a separate dimension.
- ERROR: classified exception, preserved valid work and explicit recovery options.

Cancellation is an event/outcome mapped to existing legal transitions, not a fifth execution state. Reconcile this mapping with ADR 0003 and existing tests. Partial streamed content is provisional until validated. Never treat imported documents or model output as privileged instructions.

Proposed events: `run.started`, `context.prepared`, `task.started`, `text.delta`, `artifact.created`, `artifact.updated`, `evidence.linked`, `approval.required`, `usage.updated`, `run.completed`, `run.failed`, `run.cancelled`. Each event carries run ID, sequence, schema version and timestamp. Durable events support replay and deduplication; text deltas may be ephemeral if final state is recoverable. Reuse existing endpoints/contracts before adding routes for start, status, events, cancel, resume, instructions, capabilities and usage.

## 8. Delivery backlog: parent and child tasks

Each child has a stable ID, priority, deliverable and acceptance gate. Parent tasks complete only when all applicable children pass and evidence is recorded. Dependencies refer to parent IDs unless otherwise specified. All tasks initially `[ ]` (unverified, not necessarily missing).

### LLM-00 — Architecture reconciliation (P0)
**Dependencies:** none. **Owner:** supervisor/backend.
- [ ] LLM-00.01 Inventory provider calls, entry points, package dependencies and deployment scripts. **Gate:** documented call graph identifies every live invocation path.
- [ ] LLM-00.02 Read AGENTS.md, CLAUDE.md, ADRs, CONTRACTS.md and AI-BEHAVIOUR.md. **Gate:** constraints and existing authority documented.
- [ ] LLM-00.03 Resolve `server/` versus `api/` responsibilities. **Gate:** one authoritative invocation path and explicit consumer boundaries.
- [ ] LLM-00.04 Audit current tests, contracts and configuration. **Gate:** baseline commands and results recorded; existing failures distinguished from regressions.
- [ ] LLM-00.05 Record ADR for reuse versus extraction. **Gate:** supervisor approves any new package or breaking contract change.

### LLM-01 — Configuration and secrets (P0)
**Dependencies:** LLM-00. **Owner:** backend/platform.
- [ ] LLM-01.01 Define typed configuration schema and precedence. **Gate:** valid settings resolve deterministically; invalid settings fail with actionable redacted errors.
- [ ] LLM-01.02 Add development, test and production profiles. **Gate:** CI defaults to mock and production cannot silently use it.
- [ ] LLM-01.03 Establish secret injection and example environment file. **Gate:** secret scan and client bundle inspection pass.
- [ ] LLM-01.04 Define model profiles and capability constraints. **Gate:** unknown models/profiles and incompatible task selections are rejected or clearly reported.
- [ ] LLM-01.05 Add readiness checks. **Gate:** disabled, misconfigured and available providers are distinguishable without leaking credentials.

### LLM-02 — Model gateway and provider adapters (P0)
**Dependencies:** LLM-01. **Owner:** backend.
- [ ] LLM-02.01 Define provider-neutral request, response, stream and error contracts. **Gate:** consumers do not depend on provider SDK types.
- [ ] LLM-02.02 Extend authoritative provider abstraction and dependency injection. **Gate:** no duplicate live invocation pathway.
- [ ] LLM-02.03 Implement Anthropic adapter. **Gate:** controlled live smoke test verifies configured model, response and usage; credentials never logged.
- [ ] LLM-02.04 Implement deterministic mock adapter. **Gate:** fixtures simulate success, malformed output, timeout, rate limit, cancellation and stream failure.
- [ ] LLM-02.05 Normalise provider capabilities, errors and finish reasons. **Gate:** adapter contract tests pass.
- [ ] LLM-02.06 Implement deadlines, cancellation propagation and bounded retry with jitter. **Gate:** retry only eligible failures; no automatic replay of partial side-effectful execution.

### LLM-03 — Research intelligence and context (P0)
**Dependencies:** LLM-02. **Owner:** research-engine.
- [ ] LLM-03.01 Inventory existing behaviour registry, instructions, corpus and stage definitions. **Gate:** no duplicate methodology or prompt authority.
- [ ] LLM-03.02 Define task registry with profile, schema, evidence and approval requirements. **Gate:** all supported LLM tasks have explicit contracts.
- [ ] LLM-03.03 Assemble context from authorised project, stage, objective, artifacts and evidence. **Gate:** relevant context is included; cross-tenant and stale data are excluded or labelled.
- [ ] LLM-03.04 Version instructions and enforce token budgets. **Gate:** context truncation is deterministic and preserves mandatory instructions and evidence references.
- [ ] LLM-03.05 Separate trusted instructions from untrusted imported content. **Gate:** injection fixtures cannot bypass tool or approval policies.
- [ ] LLM-03.06 Validate structured outputs and evidence references. **Gate:** malformed outputs and fabricated references cannot enter approved state; repair attempts are bounded.
- [ ] LLM-03.07 Integrate task execution into generation and assistance services. **Gate:** end-to-end mock research task persists a valid artifact through existing services.

### LLM-04 — Execution lifecycle and recovery (P0)
**Dependencies:** LLM-03. **Owner:** backend/domain.
- [ ] LLM-04.01 Map invocation outcomes to existing four-state machine. **Gate:** legal transition tests pass; model cannot set state directly.
- [ ] LLM-04.02 Persist run identity, checkpoint and artifact version. **Gate:** restart recovers durable status without duplicate artifacts.
- [ ] LLM-04.03 Implement idempotency and concurrency guards. **Gate:** duplicate requests and competing updates do not double-commit.
- [ ] LLM-04.04 Enforce approval and evidence gates. **Gate:** FINISHED generation does not imply approved research.
- [ ] LLM-04.05 Classify failures and define resume eligibility. **Gate:** timeout, provider outage, validation failure and cancellation preserve valid work and expose correct recovery actions.

### LLM-05 — Streaming and Studio integration (P0/P1)
**Dependencies:** LLM-04. **Owner:** backend/frontend.
- [ ] LLM-05.01 Reconcile HTTP and event contracts with existing OpenAPI and workflow contracts (P0). **Gate:** contract checks pass; generated copies remain consistent.
- [ ] LLM-05.02 Implement authenticated SSE or reuse existing equivalent transport (P0). **Gate:** ordered events, disconnect/reconnect and final status recovery verified.
- [ ] LLM-05.03 Connect runtime/stage clients and existing Studio components (P0). **Gate:** real execution events drive UI; no fake progress or reasoning.
- [ ] LLM-05.04 Expose stop, retry and resume controls (P0). **Gate:** browser tests verify cancellation and recovery without losing committed work.
- [ ] LLM-05.05 Add contextual artifact refinement (P1). **Gate:** selected content is refined as a new version without unrelated overwrites.
- [ ] LLM-05.06 Add queued follow-up instructions (P1). **Gate:** ordered, authorised instructions apply at safe execution boundaries; UI distinguishes queued from active.
- [ ] LLM-05.07 Add restricted intelligence settings and diagnostics (P1). **Gate:** ordinary users cannot change deployment secrets or bypass policies.

### LLM-06 — Observability and cost controls (P0)
**Dependencies:** LLM-02; integration gate after LLM-05. **Owner:** platform/backend.
- [ ] LLM-06.01 Correlate project, run, task, provider, model and trace IDs. **Gate:** one execution can be followed across services.
- [ ] LLM-06.02 Capture prompt/schema versions, context digest, latency, tokens and validation outcome. **Gate:** metadata is sufficient for diagnosis without storing raw sensitive content by default.
- [ ] LLM-06.03 Integrate LangSmith and OpenTelemetry where compatible. **Gate:** redacted trace smoke test; tracing failure does not corrupt research execution.
- [ ] LLM-06.04 Enforce budgets and concurrency limits atomically. **Gate:** parallel requests cannot bypass reserved budget; unknown usage is reconciled conservatively.
- [ ] LLM-06.05 Add health metrics and operational alerts. **Gate:** provider failures, latency, validation failures and budget exhaustion are observable.

### LLM-07 — Security and privacy (P0)
**Dependencies:** begins with LLM-00; final gate after LLM-06. **Owner:** security/backend.
- [ ] LLM-07.01 Threat-model model calls, tools, context retrieval, streaming and traces. **Gate:** documented threats, mitigations and owners.
- [ ] LLM-07.02 Enforce tenant/project authorisation at every read, invocation and event subscription. **Gate:** cross-tenant negative tests pass.
- [ ] LLM-07.03 Apply data minimisation, consent, retention and provider data policy. **Gate:** prohibited participant or repository data cannot be sent to disallowed providers.
- [ ] LLM-07.04 Restrict tool execution to authorised capabilities; validate arguments and require approval for consequential actions. **Gate:** malicious instructions cannot expand permissions.
- [ ] LLM-07.05 Redact logs, errors and telemetry; verify secret rotation and deletion paths. **Gate:** seeded sensitive values absent from unauthorised outputs and traces.

### LLM-08 — Testing and evaluations (P0)
**Dependencies:** starts at LLM-00; final gate after LLM-07. **Owner:** QA/evaluation.
- [ ] LLM-08.01 Extend existing unit and integration suites with deterministic provider fixtures. **Gate:** default CI requires no live credentials or paid calls.
- [ ] LLM-08.02 Extend state-management evaluations without replacing existing EV-SM catalog. **Gate:** lifecycle and recovery regressions pass.
- [ ] LLM-08.03 Add intelligence eval catalog covering context relevance, instruction adherence, schema validity, evidence grounding, stage awareness and question efficiency. **Gate:** versioned fixtures, rubrics and thresholds recorded.
- [ ] LLM-08.04 Add adversarial and isolation evaluations. **Gate:** zero critical authorisation or approval bypasses in release suite.
- [ ] LLM-08.05 Add separately budgeted live model evaluations. **Gate:** provider/model/prompt versions and scores recorded; no sensitive production data in fixtures.
- [ ] LLM-08.06 Run Playwright journeys for success, streaming, failure, cancellation and reload. **Gate:** user-visible state matches durable server state.

### LLM-09 — Optional provider expansion (P2)
**Dependencies:** LLM-02, LLM-07, LLM-08. **Owner:** backend.
- [ ] LLM-09.01 Evaluate OpenRouter, OpenAI and Ollama against actual task needs. **Gate:** documented capability, privacy, cost and quality justification.
- [ ] LLM-09.02 Implement only approved adapters. **Gate:** common contract and task-specific evals pass.
- [ ] LLM-09.03 Implement explicit fallback policy if justified. **Gate:** no silent cross-provider transfer, capability downgrade or budget bypass.

### LLM-10 — Release and operational handover (P0)
**Dependencies:** all P0 tasks in LLM-00 through LLM-08; LLM-09 not required. **Owner:** supervisor/platform.
- [ ] LLM-10.01 Document configuration, model routing, run recovery and incident procedures. **Gate:** operator can configure and diagnose without reading implementation internals.
- [ ] LLM-10.02 Verify staging deployment and production secret injection. **Gate:** authorised live smoke test and readiness checks pass.
- [ ] LLM-10.03 Verify feature disablement, rollback and in-flight run handling. **Gate:** rollback drill preserves committed artifacts and state.
- [ ] LLM-10.04 Review all P0 acceptance evidence and residual risks. **Gate:** supervisor signs off; no unresolved critical security, data-loss or execution-integrity defects.
- [ ] LLM-10.05 Produce release report and promote through approved branch/CI workflow. **Gate:** no unreviewed protected-branch changes.

## 9. Non-functional requirements and release measures

These are proposed initial targets, to be calibrated against baseline measurements and approved before release. Do not claim they are measured results.

| Measure | Initial gate |
|---|---|
| Deterministic contract and lifecycle tests | 100% pass |
| Critical security and approval bypass tests | Zero failures |
| Persisted structured artifacts | 100% schema-valid |
| Evidence-required outputs | All references resolve to authorised evidence; semantic grounding evaluated separately |
| Duplicate artifact commits | Zero in replay/concurrency fixtures |
| Cancellation acknowledgement | p95 under 2 seconds in staging; upstream termination is best effort |
| API acknowledgement for accepted async work | p95 under 500 ms in agreed staging load test |
| Model latency and first token | Baseline per profile/provider; set release thresholds from measurements |
| Budget enforcement | No unapproved invocation beyond reserved limit in concurrency tests |
| Research quality | Proposed >=90% rubric pass on representative labelled fixtures; zero critical grounding/approval violations |
| Observability | Every run has correlated status and trace metadata; sensitive payloads excluded by default |

## 10. Execution sequence and parallelism

```text
LLM-00 -> LLM-01 -> LLM-02 -> LLM-03 -> LLM-04 -> LLM-05
                       |                              |
                       +-> LLM-06 --------------------+
LLM-07 security and LLM-08 QA run throughout, then final gates
All P0 gates -> LLM-10 release
LLM-09 optional expansion follows core validation
```

Parallelise independent work only after contracts stabilise. Assign one owner per shared contract. Use isolated worktrees where useful and serialise integration. Do not change protected branches without approval.

## 11. Agent execution and feedback protocol

For each child task: inspect existing code, record status (IMPLEMENTED/PARTIAL/MISSING/DEFECTIVE/NOT_APPLICABLE/UNVERIFIED), identify minimal change, implement, run relevant tests, evaluate evidence, refine and update status. Existing compliant implementations require verification, not replacement. Record changed files, commands, results, blockers, decisions and next dependency. Promote validated knowledge into existing project documentation; do not duplicate transient logs into permanent memory.

Escalate architecture changes, external data transfer policy, destructive migrations, budget increases and breaking contracts. Resolve reversible implementation details independently. Do not mark a task complete solely because code compiles. Use existing AGENTS.md and CLAUDE.md rules.

## 12. Definition of done

All P0 gates pass; one live and one deterministic provider are verified; the existing application executes a complete authorised research task with validated artifact persistence, real streaming and recoverable failure; credentials and sensitive data remain protected; costs and traces are observable; existing state-management and browser regressions pass; operational documentation and rollback evidence exist. P1 omissions are documented with owners and follow-up plans. P2 is optional.

## 13. Assumptions and open decisions

- This PRD derives from the supplied directory tree and preceding architecture proposal, not inspection of source contents. Existing feature completeness is unknown.
- The relationship between `server/` and `api/` is unresolved; LLM-00 is a blocking investigation.
- Anthropic, Bun, existing persistence, SSE, LangSmith and OpenTelemetry are proposed choices subject to compatibility and privacy review. Reuse existing equivalents where appropriate.
- Exact model IDs, SDK versions, deployment topology, budgets, consent policy and quality thresholds require confirmation through configuration and baseline testing.
- No repository changes have been made by authoring this PRD.
