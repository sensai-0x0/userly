---
id: USERLY-ARCHITECTURE-REFACTOR-GUIDE
title: Userly Architecture Refactor Guide
status: proposed
purpose: Architectural review and guided refactoring
change_authority: explicit_user_approval
git:
  base_branch: develop
  isolated_worktree: required
  commit_after_each_work_block: required
data_preservation: required
discover_when:
  - architecture
  - directory-structure
  - model-gateway
  - ports-and-adapters
  - application-variants
  - state-management
  - agent-runtime
  - graceful-refactor
  - regression-evaluations
---

# Userly Architecture Refactor Guide

## 0. Mandatory agent operating instructions

### 0.1 Authority and scope

- **Never autonomously change the content, intent, requirements or architectural decisions in this guide. Ask the user before making any substantive change.**
- Treat the recommendations, example interfaces, target tree and migration map as proposals, not blanket authorisation to implement them. Ask before acting outside explicitly approved scope. Do not silently resolve conflicts or choose a different architecture.
- Preserve existing data, unique functionality, Git history and uncommitted user changes. No data loss is permitted. If preservation cannot be demonstrated, stop the affected work and ask the user before proceeding.
- The assessment is based on a directory tree, not verified code duplication. Inspect actual implementations before proposing changes. Do not delete or replace code merely because its name or location suggests duplication.

### 0.2 Git workflow (mandatory)

- Always create a new feature or refactor branch **from `develop`**, in an isolated Git worktree. Verify the intended repository and base revision first. If `develop` is unavailable or the base is ambiguous, stop and ask; never select an alternative branch autonomously.
- Preserve the original checkout and its uncommitted changes.
- Commit after **every completed work block**. Verify the applicable checks, inspect the diff and commit only the approved work for that block. Do not defer all commits until the end of the refactor.
- If a work block cannot be verified or requires a decision outside the approved scope, record the blocker and ask before proceeding with the affected work. Never report an unverified block as complete.

### 0.3 Progressive discovery

Read this section before any refactor. Use sections 1, 13 and 14 to establish the assessment, sequence and verification requirements. Load the remaining sections according to the responsibility under investigation.

| Task or concern | Relevant sections |
| --- | --- |
| Baseline and priorities | 1, 13 (work block 01), 14 |
| Model interfaces, gateway and providers | 2, 3, 4, 8, 9 |
| Application variants and themes | 5 |
| API and backend ownership | 6, 8 |
| Monorepo layout and dependency boundaries | 7, 8, 12 |
| Agent runtime, LangGraph and metacognition | 10 |
| State authority and workflow | 11 |
| Work-block sequencing and regression checks | 13, 14 |

The original architectural recommendations below are retained. The mandatory authority, data-preservation and Git rules above reflect the user's instructions. The source's reference labels are preserved as supplied; no missing links or external claims have been added.

### Assessment context

The directory structure suggests that Userly has grown through successive implementation phases, with new capabilities being added without fully consolidating their architectural ownership.

**The main problem is not the number of LLM directories. It is the possibility of multiple implementations owning the same responsibility.**

Having LLM-related configuration, documentation, tests and frontend components in separate locations is entirely reasonable. Having multiple model gateways, provider interfaces, execution mechanisms or routing policies is not.

My assessment is based on the supplied directory tree. I can identify structural risks and recommend boundaries, but confirming actual code duplication requires inspecting the imports, implementations and runtime entry points.

## 1. Architectural assessment

| Area | Assessment | Priority |
| --- | --- | --- |
| LLM abstraction | Potentially fragmented across several locations | Critical |
| Backend | `api/` and `server/` have unclear ownership | Critical |
| Application variants | `userly` and `userly-dark` contain substantially similar structures | Critical |
| State management | Appears spread across several architectural layers | High |
| Agent organisation | Promising separation, but runtime and specifications may be mixed | High |
| Research engine | Existing reusable package is a good architectural direction | Retain |
| Evaluations | Extensive domain-specific test structure | Retain |
| Documentation | Architectural plans, implementation guides and archives need consolidation | Medium |
| Configuration | Potentially distributed between runtime code and configuration directories | High |
| Generated artifacts | `dist/` and `test-results/` should generally be excluded from source control | Medium |

I would prioritise architectural consolidation before implementing additional intelligent capabilities. Otherwise, every new agent risks introducing another interpretation of how the application works.

## 2. Existing LLM architecture

You currently have these locations in `userly`:

```text
userly/
├── config/llm/
├── docs/llm/
├── evals/llm/
├── llm/frontend/
├── server/llm/
├── server/llm-adapters.ts
├── server/llm-catalog.ts
├── server/llm-config.ts
├── server/llm-domain.ts
├── server/llm-http.ts
├── server/llm-provider-contracts.ts
├── server/llm-sqlite-store.ts
├── server/llm-stream.ts
├── server/llm-task-registry.ts
├── server/model-gateway.ts
├── server/model-provider.ts
└── src/llm/
```

Some of these locations are perfectly legitimate. Others warrant investigation.

| Location | Recommendation |
| --- | --- |
| `config/llm/` | Retain for declarative model configuration |
| `docs/llm/` | Retain for documentation |
| `evals/llm/` | Retain for evaluation datasets and contracts |
| `llm/frontend/` | Investigate duplication with `src/llm/` |
| `server/llm/` | Candidate for consolidation into one model infrastructure module |
| `server/llm-*.ts` | Reorganise according to responsibility |
| `server/model-gateway.ts` | Candidate for the authoritative model gateway |
| `server/model-provider.ts` | Reconcile with provider contracts and adapters |
| `src/llm/` | Retain frontend functionality, but prohibit direct provider access |

The existence of `model-gateway.ts`, `model-provider.ts`, `llm-provider-contracts.ts` and `llm-adapters.ts` suggests that the beginnings of a good abstraction may already exist.

**I would inspect those implementations before writing any new model infrastructure.**

## 3. Ports and Adapters architectural pattern

What you are describing is an established software architecture called **Ports and Adapters**, also known as hexagonal architecture.

Its purpose is to prevent business logic from depending directly on external technologies. An interface defines what the application needs, while adapters implement that interface for different external systems.

> Original reference label (link not supplied): AWS Prescriptive Guidance+2

For Userly, the external technologies include language models, databases, research integrations and observability providers.

Illustrative provider options. Userly's research and metacognitive capabilities communicate through one gateway regardless of the underlying model.

### The distinction between interface, gateway and adapter

| Component | Responsibility |
| --- | --- |
| Interface / port | Defines how software communicates with a model provider |
| Gateway | Determines how authorised model operations are executed |
| Adapter | Translates the common interface into a provider-specific API |
| Router | Selects an appropriate provider and model |
| Task registry | Defines the purpose and output requirements of a model operation |
| Behaviour profile | Defines the intellectual role and research methodology |
| Observability | Records execution performance and evaluation information |

For example, your Metacognitive Agent might request a task called `evaluate_assumptions`.

Your UX Researcher might request `generate_research_brief`.

Neither should need to know whether OpenAI, Anthropic or a locally hosted model performs the task.

## 4. Illustrative general interfaces

The following is an illustrative TypeScript contract, not a replacement for your existing implementation.

```typescript
export interface ModelProvider {
  readonly id: string;

  capabilities(): ModelCapabilities;

  generate(
    request: ModelRequest,
    options?: ExecutionOptions
  ): Promise<ModelResponse>;

  stream(
    request: ModelRequest,
    options?: ExecutionOptions
  ): AsyncIterable<ModelEvent>;
}
```

Every provider adapter implements that interface.

```typescript
class AnthropicAdapter implements ModelProvider {
  // Provider-specific implementation
}

class OpenAIAdapter implements ModelProvider {
  // Provider-specific implementation
}

class OllamaAdapter implements ModelProvider {
  // Local model implementation
}

class FixtureAdapter implements ModelProvider {
  // Deterministic testing implementation
}
```

The gateway exposes a higher-level, application-facing interface.

```typescript
export interface ModelGateway {
  execute<T>(
    task: ModelTask<T>,
    context: ExecutionContext
  ): Promise<ValidatedModelResult<T>>;
}
```

The gateway is responsible for authorisation, provider selection, context sanitisation, budgets, timeouts, tracing and output validation.

The application should never directly instantiate a provider from an arbitrary feature or React component.

### Why this matters

Imagine you decide tomorrow that the Metacognitive Agent should use a powerful reasoning model, while document formatting uses a cheaper local model.

With this architecture, that becomes a configuration change rather than a software refactor.

The application remains stable while its intelligence infrastructure evolves.

## 5. Application variants: `userly` and `userly-dark`

These directories appear to contain almost two complete copies of the application.

Both have their own:

- API.
- Server.
- Research engine.
- LLM infrastructure.
- Configuration.
- Evaluations.
- Build system.
- Frontend.
- Tests.

If `userly-dark` exists principally to provide a different visual appearance, this is a significant architectural problem.

You should not maintain two backends, two state machines and two sets of research logic because one application uses a dark theme.

React supports sharing application-wide theme information without duplicating application functionality.

> Original reference label (link not supplied): React+1

I would first compare the directories to identify any legitimate functional differences, then consolidate them into one application.

### One application, multiple themes

~~~text
LightDark
Userly
DISCOVERY · RESEARCH WORKSPACE
Research brief
Establish the evidence required to validate the product's core assumptions.
Continue research
Ideation
Discovery
PMF
Usability
~~~

Same components, API, application state and intelligence. Only the presentation tokens change.

The ideal structure would be:

```text
src/
├── styles/
│   ├── tokens.css
│   ├── base.css
│   └── themes/
│       ├── light.css
│       └── dark.css
└── theme.ts
```

You can still maintain separate design experiments using Git branches or worktrees without permanently duplicating the application architecture.

**Do not delete `userly-dark` until all unique functionality and uncommitted changes have been identified and preserved.**

## 6. Backend ownership: `api/` versus `server/`

This is another area I would investigate closely.

You currently have:

```text
userly/
├── api/
│   ├── Dockerfile
│   ├── package.json
│   ├── openapi/
│   ├── services/
│   ├── src/
│   └── tests/
└── server/
    ├── http.ts
    ├── stage-http.ts
    ├── llm-http.ts
    ├── auth.ts
    ├── runner.ts
    ├── store.ts
    └── ...
```

There are several possible explanations.

| Possibility | Assessment |
| --- | --- |
| `api/` is a gateway and `server/` is an internal service | Potentially valid |
| `api/` is a newer implementation replacing `server/` | Migration may be incomplete |
| `api/` handles integrations while `server/` handles application execution | Potentially valid, but needs clearer naming |
| Both expose overlapping application capabilities | Requires consolidation |
| One is an unused legacy implementation | Candidate for retirement |

The tree alone cannot establish which is true.

Nevertheless, there should be an authoritative owner for every operation.

For example:

| Operation | Authoritative owner |
| --- | --- |
| Create research project | Project service |
| Change research execution state | Workflow service |
| Generate documentation | Documentation service |
| Execute model inference | Model gateway |
| Persist research artifacts | Artifact repository |
| Evaluate research gates | Policy engine |
| Expose HTTP endpoints | API transport layer |

An HTTP endpoint should call the appropriate application service. It should not independently implement another state machine or research policy.

## 7. Recommended target directory structure

Given Userly's growing complexity, I recommend a **modular monorepo with a modular backend**, rather than immediately splitting the application into numerous microservices.

Bun supports workspace packages, which provide a natural mechanism for managing shared code and dependencies within a repository.

> Original reference label (link not supplied): Bun Guides+1

However, the following is a logical destination. Existing files should be migrated progressively rather than moved indiscriminately.

```text
userly/
│
├── AGENTS.md
├── CLAUDE.md
├── README.md
├── package.json
├── bun.lock
├── tsconfig.json
├── .env.example
├── .gitignore
│
├── apps/
│   ├── web/
│   │   ├── package.json
│   │   └── src/
│   │       ├── app/
│   │       ├── features/
│   │       │   ├── projects/
│   │       │   ├── research/
│   │       │   ├── documentation/
│   │       │   ├── intelligence/
│   │       │   ├── integrations/
│   │       │   ├── evaluations/
│   │       │   └── metacognition/
│   │       ├── components/
│   │       ├── api/
│   │       ├── hooks/
│   │       └── styles/
│   │           └── themes/
│   │
│   ├── api/
│   │   ├── package.json
│   │   ├── Dockerfile
│   │   └── src/
│   │       ├── bootstrap/
│   │       ├── routes/
│   │       ├── middleware/
│   │       ├── auth/
│   │       └── composition/
│   │
│   └── agent-worker/         # If independently executed
│       ├── package.json
│       └── src/
│
├── packages/
│   ├── contracts/
│   │   ├── projects/
│   │   ├── research/
│   │   ├── artifacts/
│   │   ├── execution/
│   │   ├── events/
│   │   └── intelligence/
│   │
│   ├── application-core/
│   │   └── src/
│   │       ├── projects/
│   │       ├── workflow/
│   │       ├── documentation/
│   │       ├── evidence/
│   │       ├── decisions/
│   │       ├── integrations/
│   │       ├── policies/
│   │       └── ports/
│   │
│   ├── research-engine/
│   │
│   ├── model-gateway/
│   │   └── src/
│   │       ├── ports/
│   │       ├── gateway/
│   │       ├── routing/
│   │       ├── providers/
│   │       ├── validation/
│   │       ├── streaming/
│   │       └── telemetry/
│   │
│   ├── agent-runtime/
│   │   └── src/
│   │       ├── supervisor/
│   │       ├── registry/
│   │       ├── orchestration/
│   │       ├── specialists/
│   │       └── communication/
│   │
│   ├── metacognition/
│   │   └── src/
│   │       ├── reflection/
│   │       ├── epistemic-memory/
│   │       ├── calibration/
│   │       ├── self-model/
│   │       └── improvement/
│   │
│   └── persistence/
│       └── src/
│           ├── sqlite/
│           ├── migrations/
│           └── repositories/
│
├── config/
│   ├── models/
│   ├── behaviours/
│   ├── agents/
│   ├── integrations/
│   └── policies/
│
├── docs/
│   ├── architecture/
│   ├── adr/
│   ├── design/
│   ├── contracts/
│   ├── operations/
│   ├── security/
│   └── archive/
│
├── plans/
│   ├── active/
│   ├── backlog/
│   └── completed/
│
├── evals/
│   ├── intelligence/
│   ├── research/
│   ├── metacognition/
│   ├── state-management/
│   └── fixtures/
│
├── tests/
│   ├── architecture/
│   ├── contracts/
│   ├── integration/
│   └── e2e/
│
├── scripts/
├── handoff/
├── .claude/
├── .agents/
└── .github/workflows/
```

### Why this structure?

| Directory | Fundamental responsibility |
| --- | --- |
| `apps/` | Independently executable application entry points |
| `packages/` | Reusable software capabilities |
| `config/` | Declarative runtime configuration |
| `docs/` | Approved knowledge about the system |
| `plans/` | Intended future changes |
| `evals/` | Evaluation definitions, datasets and grading |
| `tests/` | Executable verification across packages |
| `handoff/` | Current engineering progress and unresolved decisions |
| `.claude/` and `.agents/` | Development intelligence |

Avoid creating every proposed package immediately. A module inside `application-core` can become an independent package later if reuse, dependency isolation or deployment requirements justify it.

## 8. Dependency direction

Folder organisation is useful, but dependency direction is substantially more important.

The fundamental architectural rules should be:

- The frontend cannot import backend infrastructure.
- Domain logic cannot import provider SDKs.
- Agents cannot bypass the model gateway.
- Persistence adapters cannot define research policy.
- LLM outputs cannot directly authorise state transitions.
- Shared contracts cannot depend on application entry points.

These rules should eventually be enforced through automated import-boundary checks, not simply written into `AGENTS.md`.

## 9. Preliminary LLM migration map

This is the preliminary migration map I would give to Claude Code.

| Existing file | Proposed responsibility or destination |
| --- | --- |
| `model-gateway.ts` | `model-gateway/src/gateway/` |
| `model-provider.ts` | `model-gateway/src/ports/` |
| `llm-provider-contracts.ts` | Provider port contracts |
| `llm-adapters.ts` | `model-gateway/src/providers/` |
| `llm-catalog.ts` | Model catalogue and capability registry |
| `llm-config.ts` | Configuration loader and validation |
| `llm-domain.ts` | Split application-domain contracts from provider infrastructure |
| `llm-http.ts` | `apps/api/src/routes/` |
| `llm-sqlite-store.ts` | `packages/persistence/` |
| `llm-stream.ts` | Model streaming and HTTP transport, separated by responsibility |
| `llm-task-registry.ts` | Application-level intelligence task definitions |
| `server/llm/` | Inspect and consolidate with the above |
| `src/llm/` | Web intelligence feature and API client |
| `llm/frontend/` | Compare with web feature; migrate unique functionality |
| `llm/backend/` in `userly-dark` | Inspect for competing implementations |

I deliberately would not put everything into `packages/model-gateway/`.

For example, the task registry probably contains application-specific concepts. If it defines what a PMF research brief should contain, that belongs to Userly's research domain, not the reusable model infrastructure.

This distinction allows you to reuse the gateway across other projects without importing Userly's research methodologies.

## 10. LangGraph and the Metacognitive Agent

Your Metacognitive Agent should not have its own independent LLM infrastructure.

It should consume the same model gateway as the other research and intelligence capabilities.

I would make the following distinction between the packages:

| Capability | Owns |
| --- | --- |
| Application core | Deterministic state, policies, research execution |
| Agent runtime | StateGraphs, communication, delegation and orchestration |
| Supervisor | Coordination and exceptional judgement |
| Metacognitive Agent | Epistemic assessment, challenging assumptions, reflection |
| Continuous improvement agent | Evaluation trends and proposed procedural improvements |
| Model gateway | Authorised model execution |
| LangSmith adapter | Trace collection and model evaluation |

If you choose to implement the LangGraph system in Python while the existing application is TypeScript, treat the Python runtime as a separate executable worker with a versioned interface.

It cannot directly import the TypeScript gateway. It should either call the shared gateway over an internal API or use a compatible model port backed by the same central execution policy.

Do not introduce a Python worker and another TypeScript orchestration engine that both believe they own the application workflow.

## 11. State management consolidation

The tree contains:

```text
server/stage-state.ts
server/stage-transitions.ts
server/stage-executor.ts
server/stage-service.ts
server/stage-store.ts
server/stage-sqlite-store.ts

src/workflow/
state/
plans/state-management/
evals/state-management/
```

These may already have legitimate distinct responsibilities.

The ideal separation is:

| Responsibility | Owner |
| --- | --- |
| Legal states and transitions | Domain state machine |
| Starting and cancelling operations | Application service |
| Executing a workflow | Workflow executor |
| Saving workflow state | Repository adapter |
| Presenting workflow state | Frontend projection |
| Describing planned changes | Plans |
| Verifying behaviour | Tests and evaluations |

The frontend can have local interaction states such as whether a modal is open. It should not maintain a second authoritative version of the research execution state.

Your four-state model remains appropriate:

- `INACTIVE`
- `ACTIVE`
- `FINISHED`
- `ERROR`

Keep the research stage, execution state, evidence readiness and approval status independent.

## 12. Directory hygiene improvements

| Existing structure | Recommended action |
| --- | --- |
| Root `architecture/` | Reconcile into `docs/architecture/` if it belongs to Userly |
| Root `implementation/` | Separate approved architecture from future implementation plans |
| Root `templates/` | Separate development templates from runtime research templates |
| `plans/untitled folder/` | Inspect, rename or archive |
| `state/STATE-A.,md` | Inspect purpose and give it a meaningful filename |
| `plans/userly-significant-refactor-v0.6/` | Reconcile into active plans; archive superseded specifications |
| `metacognitive-v0.2.0-new-files.zip` | Move release archive outside active source paths |
| `dist/` | Generated build output; normally ignored |
| `test-results/` | Generated output; normally retained through CI artifacts |
| Multiple `bun.lock` files | Reconcile if adopting one Bun workspace |
| Multiple OpenAPI locations | Determine canonical contracts and generated exports |

The top-level Metacognitive Agent architecture may be intended as a reusable project-independent framework. If so, it deserves a deliberate package or repository boundary rather than being absorbed indiscriminately into Userly's documentation.

## 13. Refactor execution order

Do not reorganise everything simultaneously. That would make regression diagnosis unnecessarily difficult.

### Work block 01: Establish the baseline

Inspect actual imports, entry points, Git status, tests and deployment configuration.

### Work block 02: Reconcile application variants

Identify unique functionality in userly-dark and establish the canonical application.

### Work block 03: Consolidate model infrastructure

Identify the existing gateway, provider port, adapters and competing execution paths.

### Work block 04: Resolve backend ownership

Establish the authoritative application services and HTTP boundary.

### Work block 05: Reconcile state management

Consolidate research transitions, execution and persistence.

### Work block 06: Establish agent boundaries

Separate research specialists, metacognition and continuous improvement.

### Work block 07: Organise workspace packages

Move verified modules into packages with explicit dependency direction.

### Work block 08: Enforce architecture

Add import-boundary checks, regression evaluations and independent review.

The architectural consolidation and theme migration can partially proceed in parallel once the canonical application and shared contracts are established.

## 14. Architecture evaluations

These should become permanent CI requirements.

| Evaluation | Required outcome |
| --- | --- |
| ARCH-001 | Only approved adapters import model-provider SDKs |
| ARCH-002 | Application model requests go through the authorised gateway |
| ARCH-003 | Frontend bundles contain no server credentials or provider implementation |
| ARCH-004 | No circular package dependencies |
| ARCH-005 | Domain packages do not depend on infrastructure adapters |
| ARCH-006 | Light and dark themes use the same application services |
| ARCH-007 | Only one authoritative research state-transition implementation |
| ARCH-008 | Research and metacognitive agents respect their authority boundaries |
| ARCH-009 | Model operations can execute against deterministic fixtures |
| ARCH-010 | Authorised model operations produce appropriate LangSmith traces when tracing is enabled |
| ARCH-011 | Clean checkout installs, builds and runs reproducibly |
| ARCH-012 | Existing research and workflow regression evaluations pass |

Centralising model instrumentation will also make it much easier to measure model usage, latency, failures and token consumption. OpenTelemetry's generative AI conventions provide a useful reference for consistent instrumentation alongside LangSmith.

> Original reference label (link not supplied): OpenTelemetry+1
