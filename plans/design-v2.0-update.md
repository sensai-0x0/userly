Understood. This is an **incremental upgrade to Userly v1.0**, not a greenfield implementation or architectural rewrite.

I would designate the programme **Product Impact v1.1**, with the primary objective of enhancing the existing functionality, intelligence and interaction quality while preserving the stability of v1.0.

# **Userly v1.1: Product Impact Enhancement Programme**

## **1. Upgrade principles**

- Preserve existing functionality, routes, contracts and persisted data.
- Extend existing components and services before creating new ones.
- Establish backward-compatible contracts.
- Use additive database migrations wherever possible.
- Avoid introducing competing state-management systems.
- Prioritise independent improvements that deliver immediate value.
- Introduce advanced intelligence only after its dependencies are established.
- Maintain local persistence until deployment is authorised.

Every proposed change must first be classified as **REUSE, EXTEND, FIX, ADD or DEFER**.

# **2. Backend development**

## **HIGH priority: Foundations and contract integrity**

These tasks should commence immediately. They do not depend on future intelligence features.

| ID     | Parent task          | Child tasks                                                                               | Dependency |
| ------ | -------------------- | ----------------------------------------------------------------------------------------- | ---------- |
| BE-H01 | v1.0 baseline        | Inspect existing architecture, schemas, services, tests and persistence                   | None       |
| BE-H02 | Data model           | Reconcile projects, artifacts, trace nodes, evidence, decisions and versions              | H01        |
| BE-H03 | Contracts            | Establish canonical types, validation schemas, API contracts and compatibility rules      | H02        |
| BE-H04 | State semantics      | Separate execution, readiness, review, evidence support, freshness and integration states | H02        |
| BE-H05 | Local persistence    | Extend existing SQLite tables, migrations, indexes and transactions                       | H02–03     |
| BE-H06 | Project isolation    | Enforce project-scoped reads, writes, search and relationships                            | H03        |
| BE-H07 | Trace service        | Consolidate existing trace data and dependency-aware readiness                            | H03–05     |
| BE-H08 | Artifact integration | Connect trace nodes to existing artifact IDs, versions and provenance                     | H05–07     |
| BE-H09 | API compatibility    | Extend existing endpoints without unnecessarily breaking v1.0 consumers                   | H03–08     |
| BE-H10 | Frontend handover    | Publish validated contracts, fixtures and deterministic mock scenarios                    | H03–04     |
| BE-H11 | Regression testing   | Verify existing functionality, migrations, persistence and isolation                      | Continuous |

### **Critical data models**

| Entity           | v1.1 requirement                                 |
| ---------------- | ------------------------------------------------ |
| Project          | Preserve existing project identity               |
| Artifact         | Persistent, project-scoped research object       |
| Artifact version | Immutable content history                        |
| Trace node       | Represents a canonical Product Impact step       |
| Evidence         | Supporting or contradictory research material    |
| Relationship     | Typed connection between knowledge objects       |
| Decision         | Research-informed product decision               |
| Execution run    | Existing intelligence execution record           |
| Blocker          | Reason a dependent action cannot proceed         |
| Available action | Permitted contextual user or intelligence action |

Do not automatically create nine new tables. Inspect existing persistence and extend the authoritative models.

### **Critical state contracts**

| Dimension        | Canonical values                                           |
| ---------------- | ---------------------------------------------------------- |
| Execution        | INACTIVE, ACTIVE, FINISHED, ERROR                          |
| Readiness        | READY, PENDING, BLOCKED                                    |
| Evidence support | SUPPORTED, PARTIAL, UNSUPPORTED, CONTRADICTORY, UNASSESSED |
| Review           | DRAFT, IN_REVIEW, APPROVED, REJECTED                       |
| Freshness        | CURRENT, STALE, UNKNOWN                                    |
| Integration      | CONNECTED, DISCONNECTED, DEGRADED, NOT_REQUIRED            |

These proposed values must be reconciled with existing v1.0 contracts before adoption.

**HIGH priority acceptance gate:** Existing v1.0 functionality remains operational, data is preserved, and the frontend has validated contracts against which it can develop independently.

## **MEDIUM priority: Research intelligence**

These capabilities extend the high-priority foundations.

| ID     | Parent task              | Child tasks                                                        | Dependency |
| ------ | ------------------------ | ------------------------------------------------------------------ | ---------- |
| BE-M01 | Dependency relationships | Typed relationships, traversal, validation and cycle handling      | H02–08     |
| BE-M02 | Evidence assessment      | Support evaluation, contradictions and evidence gaps               | M01        |
| BE-M03 | Context assembly         | Retrieve relevant project, trace, artifact and evidence context    | H08        |
| BE-M04 | LLM integration          | Contextual intelligence tasks through existing gateway             | M03        |
| BE-M05 | Structured intelligence  | Validate generated findings, recommendations and proposed changes  | M04        |
| BE-M06 | Execution events         | Streaming, cancellation, recovery and artifact events              | M04        |
| BE-M07 | Change detection         | Identify material changes between artifact versions                | H08        |
| BE-M08 | Change propagation       | Identify affected dependencies and explain potential impact        | M01, M07   |
| BE-M09 | Human governance         | Approval-controlled updates and review workflows                   | M05, M08   |
| BE-M10 | Engineering delivery     | Manual delivery records and existing Git associations              | H03–07     |
| BE-M11 | Outcome foundation       | Baselines, targets, measurements and attribution limitations       | H03, M10   |
| BE-M12 | Intelligence evaluation  | Grounding, context relevance, reliability and recovery evaluations | M04–09     |

**MEDIUM priority acceptance gate:** Product Impact supports contextual intelligence, evidence-aware relationships and reviewable changes without compromising historical research knowledge.

## **LOW priority: Advanced capabilities**

These features must not become prerequisites for the core upgrade.

| ID     | Parent task                    | Child tasks                                              |
| ------ | ------------------------------ | -------------------------------------------------------- |
| BE-L01 | Semantic retrieval             | Embeddings, similarity search and hybrid retrieval       |
| BE-L02 | Advanced graph intelligence    | Complex relationship analysis and knowledge discovery    |
| BE-L03 | Proactive recommendations      | Detect emerging research gaps and suggest investigations |
| BE-L04 | External delivery integrations | Expanded GitHub, Linear and Jira capabilities            |
| BE-L05 | Analytics integrations         | PostHog and automated outcome ingestion                  |
| BE-L06 | Advanced outcome intelligence  | Cohort comparison and attribution assessment             |
| BE-L07 | Background intelligence        | Scheduled or long-running research investigations        |
| BE-L08 | Adaptive model routing         | Evaluation-driven provider and model selection           |
| BE-L09 | Historical intelligence        | Compare research decisions across project iterations     |
| BE-L10 | Deployment expansion           | PostgreSQL, object storage and distributed workers       |

Cloud deployment remains deferred until explicitly authorised.

# **3. Frontend development**

## **HIGH priority: Immediate experience improvements**

A substantial portion of this work can begin before backend enhancements are complete.

| ID     | Parent task              | Child tasks                                                      | Dependency |
| ------ | ------------------------ | ---------------------------------------------------------------- | ---------- |
| FE-H01 | v1.0 experience audit    | Inspect existing views, components, styles and interactions      | None       |
| FE-H02 | Visual hierarchy         | Clarify headings, primary actions, active context and whitespace | None       |
| FE-H03 | Information density      | Collapse pending trace steps and remove redundant content        | None       |
| FE-H04 | Design consistency       | Reuse tokens, typography, spacing and status treatments          | None       |
| FE-H05 | Navigation refinement    | Improve existing Trace and Change propagation access             | None       |
| FE-H06 | Component consolidation  | Reuse existing cards, tooltips, panels and artifact viewers      | None       |
| FE-H07 | Responsive behaviour     | Improve desktop, tablet and mobile layouts                       | None       |
| FE-H08 | Accessibility            | Keyboard navigation, focus, contrast and reduced motion          | None       |
| FE-H09 | Status presentation      | Derive consistent visual states from canonical contracts         | BE-H04     |
| FE-H10 | Dependency-aware actions | Display valid actions and explain unavailable actions            | BE-H07     |
| FE-H11 | Trace refinement         | Correct support indicators and dependency representation         | BE-H07     |
| FE-H12 | Artifact references      | Open existing project artifacts from trace nodes                 | BE-H08     |
| FE-H13 | Mock integration         | Consume validated fixtures and typed service contracts           | BE-H10     |
| FE-H14 | Regression evaluation    | Verify existing v1.0 journeys remain functional                  | Continuous |

### **Proposed immediate visual transformation**

v1.0 conceptv1.1 concept

# **Product impact**

Start by establishing what your product needs to achieve.

Frame product intent&#x20;

Product intentEstablish objectives, constraints and success criteria.Up nextAssumptionsPendingResearch planPendingEvidencePendingProduct decisionPendingEngineering changePendingDeliveryPendingMeasured outcomePending

Conceptual comparison based on the supplied review, not screenshots of the live application.

**HIGH priority acceptance gate:** Product Impact is visibly clearer, more compact, more accessible and easier to navigate, without requiring advanced LLM capabilities.

## **MEDIUM priority: AI-native interaction and motion**

| ID     | Parent task             | Child tasks                                                           | Dependency |
| ------ | ----------------------- | --------------------------------------------------------------------- | ---------- |
| FE-M01 | Interactive trace       | Expandable nodes, contextual details and relationship inspection      | FE-H11     |
| FE-M02 | Dependency highlighting | Upstream and downstream inspection through hover, focus and selection | BE-M01     |
| FE-M03 | Evidence presentation   | Supporting evidence, contradictions and missing sources               | BE-M02     |
| FE-M04 | Living artifacts        | Shared viewer, editing, versions and contextual references            | BE-H08     |
| FE-M05 | Contextual composer     | Project-aware and selection-aware intelligence input                  | BE-M03–04  |
| FE-M06 | Intelligence actions    | Explain, investigate, challenge, compare and refine                   | BE-M04–05  |
| FE-M07 | Streaming experience    | Observable activity, progressive responses and artifact emergence     | BE-M06     |
| FE-M08 | Execution controls      | Cancel, retry, recover and preserve completed work                    | BE-M06     |
| FE-M09 | Change propagation view | Affected objects, reasons, dependencies and proposed actions          | BE-M08     |
| FE-M10 | Human review            | Preview, approve, reject and revise proposed changes                  | BE-M09     |
| FE-M11 | Delivery stepper        | Integrate engineering delivery into the relevant trace node           | BE-M10     |
| FE-M12 | Outcome view            | Baselines, targets, observations and uncertainty                      | BE-M11     |
| FE-M13 | Motion system           | Shared durations, easing and meaningful transitions                   | FE-H04     |
| FE-M14 | Trace animations        | Entrance, expansion, selection and dependency highlighting            | FE-M01–02  |
| FE-M15 | State animations        | Completion, evidence changes and validated progress                   | FE-H09     |
| FE-M16 | Artifact transitions    | Version changes, saved content and contextual panel transitions       | FE-M04     |
| FE-M17 | Interaction evaluation  | Browser tests, accessibility, visual regression and performance       | Continuous |

### **Motion priorities**

| Animation                    | Priority                          | Reason                                    |
| ---------------------------- | --------------------------------- | ----------------------------------------- |
| Hover and focus feedback     | HIGH                              | Immediate interaction clarity             |
| Expand and collapse          | HIGH                              | Reduces information density               |
| Selection transitions        | HIGH                              | Maintains context                         |
| Loading and streaming        | HIGH when intelligence is enabled | Communicates real activity                |
| Dependency highlighting      | MEDIUM                            | Explains research relationships           |
| Validated status changes     | MEDIUM                            | Communicates progress                     |
| Change propagation           | MEDIUM                            | Makes complex dependencies understandable |
| Artifact version transitions | MEDIUM                            | Communicates knowledge evolution          |
| Entrance choreography        | LOW                               | Primarily orientation and polish          |
| Scroll-driven effects        | LOW                               | Optional visual enhancement               |
| Animated feedback loop       | LOW                               | Valuable once outcomes are operational    |

Prefer CSS and existing animation infrastructure. Introduce additional libraries only when justified.

## **LOW priority: Advanced experience differentiation**

| ID     | Parent task                    | Child tasks                                                    |
| ------ | ------------------------------ | -------------------------------------------------------------- |
| FE-L01 | Interactive knowledge graph    | Branching relationships, graph exploration and focus modes     |
| FE-L02 | Advanced visual storytelling   | Animated research narratives and knowledge evolution           |
| FE-L03 | Proactive intelligence         | Contextual recommendations and emerging research opportunities |
| FE-L04 | Conversation branching         | Explore alternative hypotheses without losing original context |
| FE-L05 | Advanced artifact comparison   | Rich visual differences and relationship comparisons           |
| FE-L06 | Background research            | Non-blocking investigations and queued work                    |
| FE-L07 | Advanced outcome visualisation | Historical comparisons, cohorts and interactive analytics      |
| FE-L08 | Personalised workspaces        | Saved views, preferences and adaptive layouts                  |
| FE-L09 | Advanced transitions           | Shared-element animations and coordinated spatial continuity   |
| FE-L10 | Research timeline              | Historical evolution of assumptions, decisions and outcomes    |

# **4. Parallel development schedule**

The programme should be organised into incremental releases rather than waiting for every feature to be implemented.

## **Proposed release sequence**

Relative implementation sequence, not estimated calendar durations.

v1.1.0

Foundation and immediate experience improvements

v1.1.1

Artifact integration and contextual intelligence

v1.1.2

Change propagation and engineering traceability

v1.1.3

Outcome intelligence and interaction refinement

v1.2.0

Optional advanced intelligence and integrations

The version numbers are proposed milestones and can be adapted to your existing release conventions.

# **5. What can begin immediately?**

**Backend agent**

- Audit existing contracts
- Reconcile data models
- Inspect SQLite persistence
- Establish compatibility rules
- Define state semantics
- Publish validated fixtures

**Frontend agent**

- Audit existing components
- Reduce information density
- Remove duplicated content
- Improve typography and spacing
- Refine existing navigation
- Improve accessibility

Neither agent should wait for the entire other programme to finish.

The first coordination gate is the publication of validated data models and contracts. The frontend can then implement against deterministic fixtures while the backend completes its services.

# **6. Recommended directory structure**

```
plans/
└── product-impact-v1.1/
    ├── README.md
    ├── PRD.md
    ├── BASELINE-V1.0.md
    ├── DEPENDENCIES.md
    ├── CONTRACTS.md
    ├── DATA-MODEL.md
    ├── STATE.md
    │
    ├── backend/
    │   ├── high.md
    │   ├── medium.md
    │   └── low.md
    │
    ├── frontend/
    │   ├── high.md
    │   ├── medium.md
    │   └── low.md
    │
    └── evaluations/
        ├── regression.md
        ├── contracts.md
        ├── intelligence.md
        ├── accessibility.md
        └── release.md
```

# **7. Agent execution prompt**

# Userly v1.1: Product Impact Incremental Upgrade

Implement the Product Impact enhancement programme as an incremental update to the existing Userly v1.0 application.

This is not a greenfield implementation, architectural rewrite or replacement of existing functionality.

## Establish the v1.0 baseline

Begin by comprehensively inspecting the existing application, data models, contracts, persistence, research engine, LLM integration, frontend components, design system and tests.

Establish what already works before proposing changes.

Classify every requirement as REUSE, EXTEND, FIX, ADD or DEFER.

Preserve existing compliant implementations and change only what is necessary.

## Backend priorities

Start with the HIGH priority backend programme.

Establish canonical data models, validated contracts, state semantics, project isolation, backward compatibility and local persistence.

Reconcile existing artifact, evidence, decision, execution and trace models before creating new entities.

Use additive database migrations wherever possible.

Publish validated API contracts, shared types, event schemas and deterministic fixtures for frontend consumption as early as possible.

Proceed progressively through MEDIUM and LOW priority backend tasks according to their dependencies.

Do not introduce advanced infrastructure or intelligence capabilities as prerequisites for foundational functionality.

## Frontend priorities

Start immediately with HIGH priority frontend tasks that do not depend on backend changes.

Improve visual hierarchy, information density, navigation, component consistency, responsiveness, accessibility and existing interaction patterns.

Develop against validated contracts and deterministic mock services when backend capabilities are incomplete.

Preserve the established Userly design identity.

Progressively introduce contextual intelligence, living artifacts, evidence relationships, change propagation, engineering delivery and outcome intelligence.

Use meaningful animation to communicate actual relationships, state changes and validated execution.

Do not fabricate intelligence activity or backend capabilities.

## Agent coordination

Maintain separate backend and frontend ownership.

Serialise changes to shared contracts and authoritative state models.

Parallelise independent implementation tasks.

Prevent agents from creating competing services, duplicate components or inconsistent domain definitions.

The supervisor must maintain the global dependency map and independently verify acceptance gates.

## Implementation discipline

Complete HIGH priority tasks before dependent MEDIUM priority tasks.

Complete MEDIUM priority foundations before dependent LOW priority enhancements.

Independent tasks may proceed in parallel when they do not introduce architectural conflicts.

Maintain a continuous feedback loop:

Inspect → Implement → Test → Evaluate → Refine → Validate → Promote knowledge.

Use automated tests, browser verification and independent evaluations throughout implementation.

Maintain backward compatibility and preserve existing project data.

Keep persistence local until production deployment is explicitly authorised.

## Completion requirements

Verify that the v1.0 application remains functional throughout the upgrade.

Deliver improvements progressively rather than accumulating unverified changes.

Document completed work, architectural decisions, migration requirements, test evidence, unresolved defects and deferred capabilities.

Do not mark tasks complete without evidence.

Prioritise a coherent, reliable and exceptionally crafted application over the quantity of new features.

The deliverable is an improved, validated Userly application, not a replacement architecture.

## **8. Recommended scope for the first release**

| Capability                          | v1.1.0             |
| ----------------------------------- | ------------------ |
| Backward-compatible data models     | Required           |
| Validated shared contracts          | Required           |
| Existing data preservation          | Required           |
| Compact interactive trace           | Required           |
| Consistent status semantics         | Required           |
| Clear recommended next action       | Required           |
| Project-scoped artifact references  | Required           |
| Basic contextual inspection         | Required           |
| Responsive and accessible interface | Required           |
| Essential interaction animations    | Required           |
| Advanced contextual LLM actions     | Subsequent release |
| Automated change propagation        | Subsequent release |
| Outcome intelligence                | Subsequent release |
| Advanced knowledge graph            | Deferred           |
| Cloud infrastructure                | Deferred           |

**The governing principle for v1.1 is evolution, not reconstruction.**

The most important work is ensuring the data models and contracts can support future intelligence without requiring another substantial refactor, while delivering immediate improvements to the existing user experience.

**Assumptions:** The proposed priorities are based on the supplied v1.0 review, not an independent source-code audit. Existing functionality must be verified before agents treat any listed capability as missing. The release numbering, contract extensions and task boundaries are proposed planning decisions.
