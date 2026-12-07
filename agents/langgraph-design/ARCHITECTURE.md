# LANGGRAPH.md

> Userly :: Architecture requirements and engineering invariants
>
> Status: Proposed architecture standard. Defines WHAT must exist and WHAT must remain true, not HOW implementation must occur.

## 1. Purpose and authority

Userly connects product intent, market exploration, user research, evidence, product decisions, engineering delivery and measured outcomes. Information becomes progressively more accurate as it moves through these domains. New downstream evidence can invalidate upstream assumptions and initiate controlled revisions.

LangGraph is the workflow execution layer within the existing hexagonal architecture. It is not the canonical data model, database, integration platform or source of product truth.

MUST denotes a mandatory requirement; SHOULD denotes a preferred direction requiring justification if departed from; MAY denotes an optional capability. Existing approved architectural decisions take precedence over proposed details in this document. Conflicts must be recorded and resolved before implementation.

## 2. Integrated data model and interfaces FIRST

No graph implementation or structural refactoring may precede an inventory and reconciliation of existing domain entities, schemas, interfaces, persisted records, API contracts, events, identifiers and relationships.

The integrated model must represent the entire product intelligence lifecycle, not merely the inputs and outputs of individual agents. Existing models must be reused or extended wherever appropriate. Duplicate representations must be reconciled without losing information or meaning.

### 2.1 Language and contract requirements

- Python: use Pydantic models for validated domain and boundary contracts, with typed service interfaces.
- TypeScript: use explicit interfaces or equivalent types, accompanied by runtime validation at untrusted and persistence boundaries. Static interfaces alone are insufficient.
- Where both languages exist, maintain a consistent versioned contract across them. Do not introduce competing sources of schema truth.
- Language selection must respect the existing repository and approved architecture. This document does not mandate a language migration.
- Domain contracts must remain independent of LangGraph, model providers, transport protocols and vendor SDKs.
- Distinguish canonical domain entities, graph execution state, integration payloads, commands, events and intelligence results.
- Define required fields, optionality, null semantics, identifiers, cardinality, units, lifecycle states, invariants, ownership, compatibility and error semantics.
- Unknown fields must not disappear silently. Preserve their original representation or explicitly account for them in a lossless migration mapping.

### 2.2 Minimum integrated domain coverage

The following are conceptual responsibilities, not instructions to create new tables or duplicate existing classes. Reconcile each with existing repository entities.

| Domain | Required information |
|---|---|
| Workspace and project | Tenant, ownership, access scope, project identity and lifecycle |
| Intent and objectives | Original user input, goals, constraints, success criteria and revisions |
| Hypothesis and assumption | Testable claim, rationale, status, uncertainty and supporting or opposing evidence |
| Market and competitor | Segment, opportunity, alternatives, observations, source and observation date |
| User and persona | Research population, consent scope, segmentation, findings and provenance |
| Research plan and activity | Questions, methodology, instruments, participants or references, execution status |
| Evidence and observation | Original source reference, raw observation, extracted finding, provenance, reliability and limitations |
| Claim and synthesis | Interpretation, evidence links, contradictions, uncertainty and version |
| Product decision | Alternatives, rationale, authority, evidence, status and supersession |
| Artifact and revision | Document identity, content or reference, version, lineage, approval and dependencies |
| Engineering delivery | Requirement, feature, work item, repository reference, acceptance criteria and delivery status |
| Outcome and measurement | Metric definition, baseline, observation window, observed value and attribution limitations |
| Dependency relationship | Typed relationship, source and target identities, versions, direction and provenance |
| Workflow execution | Run, thread, capability, input and output references, status, attempts and trace references |
| Integration transaction | External identity, operation, mapping version, outcome, reconciliation and audit references |
| Improvement proposal | Evaluation evidence, proposed change, scope, authority, test results and promotion status |

### 2.3 Cross-domain invariants

Every applicable record must retain stable identity, tenant/project scope, schema version, lifecycle status, timestamps, provenance and revision lineage. Relationships must remain resolvable. Raw evidence must remain distinguishable from interpretations. Absence of evidence must not become negative evidence. Confidence must not be confused with truth or causal attribution.

The model must distinguish unknown, not collected, not applicable, invalid, contradicted and intentionally withheld information. Preserve meaningful distinctions between null, empty and absent values.

### 2.4 Required boundary interfaces

| Interface responsibility | Contract obligation |
|---|---|
| Workflow activation | Accept validated intent or event, scope, correlation and activation authority |
| Processing capability | Declare typed input, output, preconditions, postconditions, errors and side effects |
| Domain state | Read and propose changes to authoritative records with version and authorization constraints |
| Evidence | Retrieve and register source-backed observations without destroying original evidence |
| Dependency analysis | Identify affected entities and explain the relationships that make them affected |
| Intelligence | Accept capability requirements and context; return validated results, uncertainty and trace references |
| Integration | Translate canonical contracts to external schemas and preserve transaction outcomes |
| Governance | Evaluate proposed actions against deterministic policy and approval requirements |
| Event publication | Communicate committed changes with identity, version, causation and correlation |
| Evaluation | Record execution quality, baseline comparisons, findings and improvement proposals |

Every boundary must specify failure semantics and ownership. An LLM response is untrusted input until validated. A successful schema validation does not establish factual correctness.

## 3. Absolute preservation requirement: NO DATA LOSS

Refactoring is not permission to discard existing work. Preserve data, semantics, identifiers, relationships, history, provenance, existing functionality and externally observable contracts unless an explicitly approved change says otherwise.

### 3.1 Before change

- Inventory existing schemas, migrations, databases, fixtures, documents, graph state, integrations, tests and consumers.
- Identify the authoritative source for each domain and every known duplicate or conflicting representation.
- Establish a recoverable baseline, including relevant persisted state and a verified restoration capability.
- Account for every existing field, record type, relationship, enum value and externally consumed contract in a compatibility or migration assessment.
- Identify in-flight workflows, historical checkpoints and outstanding integration transactions that could be affected.

### 3.2 During change

- Prefer additive, backward-compatible evolution and reuse of existing capabilities.
- Preserve original values when normalization, summarization or conversion cannot be reversed exactly.
- Preserve stable identifiers or maintain a complete resolvable identity mapping.
- Preserve unknown and legacy fields until their disposition is explicitly approved.
- Quarantine invalid or unmappable records with their original payload and reason; never silently skip them.
- Preserve historical revisions and evidence references; never overwrite history with a newer interpretation.
- Maintain compatibility for existing consumers and in-flight workflows or provide a verified transition path.
- Prevent duplicate external effects and reconcile partial failures.
- Do not remove existing code, schemas, storage or compatibility paths solely because a replacement has been proposed.

### 3.3 Acceptance and release gate

No destructive migration or retirement of legacy functionality is permitted until preservation has been demonstrated and approved. Evidence must include record-level reconciliation, field-level semantic comparison, relationship integrity, historical revision integrity, consumer compatibility, recovery verification and regression tests. Record counts alone are insufficient. Unexplained differences block release.

The preservation requirement does not override lawful deletion, consent withdrawal, privacy obligations or approved retention policies. Such deletions must be authorized and auditable without retaining prohibited content.

## 4. Architectural boundaries

The existing hexagonal architecture must be maintained. Domain logic and contracts belong to the application core. LangGraph is an orchestration adapter/runtime. External tools and model gateways are accessed through explicit ports. No domain entity may depend on a provider-specific SDK or LangGraph runtime type.

```mermaid
flowchart TD
    A[User intent or domain event] --> B[Deterministic main graph]
    B --> C[Processing capability contracts]
    C --> D[Deterministic subgraphs and functions]
    C --> E[Hybrid or intelligence-enabled subgraphs]
    D --> F[Validated outcomes]
    E --> F
    F --> B
    B --> G[Domain and governance ports]
    G --> H[Canonical product knowledge]
    E --> I[Intelligence port]
    I --> J[Model gateway]
    D --> K[Integration ports]
    E --> K
    H --> L[Committed domain events]
    L --> A
```

The diagram expresses responsibility and information flow, not a required graph topology or deployment layout.

## 5. Deterministic main graph

The main graph MUST be deterministic. Given the same validated state, policy version and explicit input events, its routing and authorization decisions must be reproducible. External observations and probabilistic results are explicit inputs, not hidden sources of routing authority.

The main graph owns workflow activation, lifecycle, capability selection, dependency ordering, governance enforcement, dispatch, outcome validation, failure classification and completion. It must support the established hybrid activation model: user-initiated and event-initiated workflows under explicit policy.

The main graph must not invoke an LLM to decide its next edge, delegate governance to an agent, perform semantic research itself, embed provider-specific logic or become a second canonical data store.

Intelligence on demand is permitted through a bounded processing capability. Its output is a proposal or observation. Deterministic policy evaluates that output before any consequential transition.

The existing G01–G05 governance gates must be preserved and reconciled with their approved definitions. This document does not redefine their semantics.

## 6. Subgraphs are processing capabilities, not necessarily agents

A subgraph exists to produce a defined outcome from defined inputs. It may contain zero, one or multiple LLM calls. It may consist entirely of ordinary functions. A simple transformation does not need to become a StateGraph merely to satisfy an architectural pattern.

| Capability class | Required purpose |
|---|---|
| Deterministic transformation | Normalize, map, aggregate, calculate or restructure information |
| Validation | Enforce contracts, invariants, completeness and policy |
| Integration | Retrieve or exchange information through authorized external ports |
| Intelligence-enabled | Interpret ambiguity, synthesize evidence or propose judgments |
| Hybrid | Combine deterministic processing and bounded intelligence |

Every capability must declare its identity, purpose, contract version, input and output, required dependencies, preconditions, postconditions, authority, side effects, failure modes, observability and evaluation criteria.

Subgraphs must return validated outcomes to their caller. They must not bypass governance, silently mutate unrelated domain state, invoke unrelated capabilities without declared authority or independently expand their scope. Shared functionality should be reused rather than duplicated across subgraphs.

The previously proposed specialist catalogue covers intent, repository intelligence, market, competitors, users, research design, evidence synthesis, product decisions, documentation evolution, engineering alignment, outcomes and continuous improvement. Reconcile this catalogue against existing capabilities before deciding boundaries or count. Twelve is not a requirement to create twelve new agents.

## 7. State and communication

Graph state is a bounded execution representation, not the authoritative product knowledge model. It must retain sufficient references, versions, inputs, outcomes and execution metadata to support recovery and audit.

Parent and child graphs communicate through explicit typed contracts. Cross-workflow communication occurs through validated domain events or authorized application interfaces. Do not use conversational message history as a substitute for structured domain data.

Parallel execution is appropriate for independent work. Concurrent results must have explicit merge semantics, preserve all relevant findings and detect conflicts rather than silently choosing a last writer. Dependencies must be respected before aggregation or commitment.

Workflow persistence must support recovery, interruption, cancellation, retries and version compatibility. A checkpoint is not proof that a domain transaction or external action completed. Repeated execution must not create unintended duplicate effects.

## 8. Knowledge dependency and self-improving documentation

Maintain a distinction between the execution graph (how work proceeds) and the knowledge dependency graph (how claims, evidence, decisions and artifacts relate).

A committed downstream change must be capable of notifying affected upstream domains. The system must identify impacted entities, mark stale or contradicted information, determine whether re-evaluation is required, activate authorized processing and preserve the resulting revision history.

A revision must retain its predecessor, evidence, reason for change, affected dependencies and approval status. Unaffected information must remain intact. Conflicting evidence must remain visible until resolved; unsupported claims must not be promoted as established facts.

Change propagation must be bounded, deduplicated and auditable. Cycles must not create endless reprocessing. External tools must receive compatible, validated representations of approved changes, with reconciliation of delivery outcomes.

## 9. Intelligence and model independence

LLMs are optional processing dependencies. Use them only when conventional computation cannot adequately satisfy the required judgment or interpretation. Deterministic functions remain preferred for known transformations, validation, arithmetic and policy enforcement.

The intelligence port must express task capability, context scope, expected result contract and applicable constraints independently of a particular model. The existing Bifrost gateway direction must be preserved behind the port. Provider selection, fallback and routing must not require graph topology or domain contract changes.

Model interchangeability is a contract objective, not a guarantee of equivalent reasoning quality. Provider changes must satisfy capability compatibility and regression evaluation. All intelligence operations must have bounded cost, time, iteration and data access scope.

## 10. Supervisor, metacognition and improvement

The supervisor provides bounded operational advice when ambiguity or exceptional conditions require it. It does not own deterministic execution authority.

The Metacognitive Agent evaluates epistemic quality: assumptions, reasoning, contradictory evidence, uncertainty, blind spots and the adequacy of evaluation itself. It must preserve the approved self-authority boundary and cannot silently change production policy.

The Continuous Improvement capability evaluates execution and intelligence performance, proposes improvements and records comparative evidence. Improvement proposals must be versioned, testable, scoped, reversible and subject to the established promotion authority. No unapproved self-modification of production behavior is permitted.

## 11. Observability, evaluation and security

LangSmith must be incorporated into every LLM-enabled capability, including supervisor, metacognitive and evaluation calls. Traces must correlate with workflow, capability, model/configuration version and relevant domain references. Trace failures must be observable. Sensitive content must be protected through access scope, redaction and retention requirements.

Deterministic operations must also be observable and testable without requiring an LLM. Evaluation must cover contract validity, routing reproducibility, evidence grounding, uncertainty, output quality, provider compatibility, cost, latency, recovery, data preservation and tenant isolation.

External content is untrusted data, not authority to alter system policy. Authorization must apply to every read, write, tool action and event activation. Tenant boundaries must survive parallel execution, persistence, tracing and recovery.

## 12. Dependency-ordered delivery requirements

| Stage | Required outcome before progression |
|---|---|
| 0. Discovery | Existing architecture, data, contracts and functionality inventoried; baseline recoverable |
| 1. Integrated model | Existing schemas reconciled; domain and boundary contracts approved; preservation mapping complete |
| 2. Deterministic orchestration | Main graph and governance behavior validated with existing or fixture capabilities |
| 3. Processing integration | Existing functions and specialist workflows connected through validated contracts |
| 4. Intelligence integration | Provider-neutral intelligence port, Bifrost compatibility and LangSmith coverage verified |
| 5. Knowledge evolution | Evidence-driven revision and upstream/downstream propagation demonstrated |
| 6. Governed improvement | Evaluation baselines, improvement proposals and promotion controls demonstrated |

Stages are acceptance dependencies, not a mandate to rewrite working components. Existing functionality that already satisfies a stage should be retained and verified. Independent work may proceed in parallel after its prerequisites are met.

## 13. Definition of done

- [ ] Existing data, schemas, identifiers, relationships and history are reconciled and preserved.
- [ ] Existing functionality and consumers remain supported or have approved transition paths.
- [ ] Integrated domain contracts precede graph-specific implementation.
- [ ] Main graph routing and governance are deterministic and reproducible.
- [ ] Subgraphs and functions have explicit contracts and bounded responsibilities.
- [ ] LLMs are optional, justified and isolated behind the intelligence port.
- [ ] All LLM operations are traceable through LangSmith.
- [ ] Parallel processing preserves findings and detects conflicts.
- [ ] Recovery and retries do not cause unintended duplicate effects or data loss.
- [ ] Downstream evidence can initiate controlled upstream revisions.
- [ ] Knowledge history, provenance and uncertainty remain visible.
- [ ] Improvement authority is explicit and governed.
- [ ] Preservation, compatibility, security and regression evidence has been reviewed.

## 14. Instructions to implementation agents

Read the existing repository and approved architecture before proposing changes. Identify what already works, what can be reused, what is missing and what is inconsistent. Produce a contract and preservation assessment before structural changes. Do not infer that an absent requirement in this document authorizes deletion or replacement. Escalate unresolved conflicts, destructive changes and authority changes. Prefer the smallest coherent change that satisfies the requirements.

This standard deliberately leaves implementation choices open: graph APIs, concrete state classes, persistence engines, event transports, migration techniques, deployment topology and exact subgraph decomposition must be justified against the existing system.

## 15. Verification status and references

This standard is based on the available Userly architecture discussion, not a fresh inspection of the repository or the exported specification archive. Existing entity names, gate semantics, schema versions and implementation coverage must be verified before adoption. The conceptual interface catalogue and delivery gates are proposed requirements, not claims about existing code.

Reference documentation:

- https://docs.langchain.com/oss/python/langgraph/overview
- https://docs.langchain.com/oss/python/langgraph/graph-api
- https://docs.langchain.com/oss/python/langgraph/use-subgraphs
- https://docs.langchain.com/oss/python/langgraph/persistence
- https://docs.langchain.com/oss/python/langgraph/durable-execution
- https://docs.langchain.com/langsmith/evaluation-types
