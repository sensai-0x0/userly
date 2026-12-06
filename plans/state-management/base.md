# **Designing a state-aware AI research interface**

For `uiux-sensAI-researcher`, I would move away from the conventional chatbot paradigm and towards a **state-driven research workspace with an embedded AI collaborator**.

The LLM should change its objectives, available tools, interaction style, questions and expected outputs depending on where the user is in the product lifecycle.

However, the LLM should **not control the application's state machine**. It should operate within the boundaries established by that machine.

This aligns with Anthropic's recommendation to favour predictable workflows where tasks have defined stages, and Microsoft's human-AI interaction guidelines around contextual assistance, correction, transparency and user control.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.anthropic.com\&sz=32)

anthropic.com+2



## **1. Separate lifecycle, execution state and AI behaviour**

Your four states are a good starting point. I would retain them rather than introduce a complicated hierarchy of visible states.

The important improvement is to separate three dimensions.

DIMENSION 01 · PRODUCT LIFECYCLE

Ideation

Discovery

PMF

POC

Usability

Deployment

DIMENSION 02 · EXECUTION STATE

INACTIVE

ACTIVE

FINISHED

ERROR

DIMENSION 03 · AI BEHAVIOUR

Instructions

Available tools

Required context

Expected artifacts

Interaction style

Acceptance criteria

The lifecycle determines the research objective. The execution state determines what is happening. The behaviour profile determines how the LLM assists.

This avoids creating dozens of states such as `DISCOVERY_ACTIVE`, `DISCOVERY_ERROR`, `PMF_ACTIVE` and so forth.

Each research stage can maintain its own independent execution state.

## **2. The four-state machine**

| State      | LLM behaviour                                            | Interface behaviour                                               |
| ---------- | -------------------------------------------------------- | ----------------------------------------------------------------- |
| `INACTIVE` | Does not automatically invoke a model                    | Explain purpose, prerequisites and expected deliverables          |
| `ACTIVE`   | Execute the current stage's behaviour profile            | Show progress, relevant questions, draft artifacts and controls   |
| `FINISHED` | No automatic generation; assistance available on request | Display validated documentation, evidence and next actions        |
| `ERROR`    | No uncontrolled model retries                            | Explain failure, preserve progress and offer appropriate recovery |

### **My recommended enhancement: state reasons**

Keep the four states, but introduce an additional typed `status_reason`.

For example, `ACTIVE` may mean generating documentation, waiting for the user, validating an artifact or awaiting approval.

These situations should not all look like a spinning loading indicator.

| State    | Possible reasons                                                                   |
| -------- | ---------------------------------------------------------------------------------- |
| INACTIVE | Not started, missing prerequisites, stale input, cancelled                         |
| ACTIVE   | Queued, gathering context, generating, validating, awaiting input, awaiting review |
| FINISHED | Required artifacts validated                                                       |
| ERROR    | Network failure, invalid output, permission failure, timeout, persistence failure  |

Missing research evidence and pending approvals are normal workflow conditions, not system errors.

## **3. How the LLM should evolve throughout the lifecycle**

The AI should have a consistent identity but different professional responsibilities at each stage.

Think of it as one research collaborator changing its working methodology, rather than six unrelated chatbots.

| Lifecycle stage     | AI role                           | Documentation produced                                          |
| ------------------- | --------------------------------- | --------------------------------------------------------------- |
| Ideation            | Product strategist                | Product vision, problem statement, assumptions, objectives      |
| Discovery · G01–G02 | UX researcher                     | Research brief, audience hypotheses, personas, interview guides |
| Validation · G03    | Market researcher                 | PMF hypotheses, survey designs, experiment plans                |
| POC                 | Product and design reviewer       | Journey maps, feature priorities, prototype evaluation plans    |
| Usability · G04     | Usability researcher              | Test protocols, accessibility plans, findings templates         |
| Deployment · G05    | Continuous improvement researcher | Instrumentation plans, feedback strategy, research roadmap      |

The deployment stage should produce documentation for future live research. It should not automatically deploy software, instrument production systems or collect live data.

Each stage inherits relevant, validated information from previous stages. The user should never have to repeatedly explain the product, its audience or its purpose.

## **4. Recommended interface**

Rather than having a chatbot dominate the interface, make the **research artifact the primary object** and the AI its collaborator.

## **SensAI Researcher**

Illustrative interactive workspace

Ideation

Discovery

PMF

POC

Usability

Deployment

Simulate execution state

InactiveActiveFinishedError

DISCOVERY WORKSPACE

● Generating documentation

# **Research brief**

Research draft

Establish research questions, user hypotheses and discovery methods.

Objective

Available evidence

Assumptions and unknowns

Research approach

Success criteria

**UX researcher**

Preparing the draft using available project context.

Cancel generation

Interactive design prototype. Select a stage or execution state to explore the interface. No model requests are made.

The production interface should have four principal areas:

- **Lifecycle navigation:** shows available and completed documentation stages.
- **Artifact workspace:** editable, versioned research documentation.
- **Contextual AI assistant:** changes behaviour according to the selected stage.
- **Evidence and activity inspector:** displays sources, validation outcomes, errors and history on demand.

Microsoft's human-AI interaction research emphasises efficient correction, contextual information and making AI capabilities understandable. These are particularly important when users are editing consequential AI-generated documentation.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.microsoft.com\&sz=32)

Microsoft HAX Toolkit+1



## **5. Improvements I would prioritise**

| Priority | Enhancement                       | Value                                                     |
| -------- | --------------------------------- | --------------------------------------------------------- |
| P0       | Persistent checkpoints            | Recover work after interruption or refresh                |
| P0       | Structured AI output              | Prevent malformed or incomplete documents                 |
| P0       | Context inheritance               | Eliminate repeated questions                              |
| P0       | Artifact versioning               | Preserve user edits and earlier generations               |
| P0       | Stage-specific behaviour profiles | Predictable AI responsibilities                           |
| P0       | Deterministic completion criteria | Prevent premature completion                              |
| P1       | Dependency-based invalidation     | Identify documents affected by changed assumptions        |
| P1       | Section-level regeneration        | Improve one section without rewriting everything          |
| P1       | Evidence inspector                | Make claims and sources independently inspectable         |
| P1       | Bounded recovery                  | Avoid infinite retries and unnecessary model consumption  |
| P2       | Contextual model selection        | Optimise cost and capability after measuring actual needs |

The particularly powerful feature is **dependency-based invalidation**.

Suppose the user changes the intended customer from enterprise cybersecurity teams to small businesses. The application should identify which personas, surveys, PMF hypotheses and usability protocols are affected.

It should mark those artifacts stale and explain why, rather than silently rewriting the entire project.

## **6. Error exceptions and recovery**

| Exception              | Handling                                               |
| ---------------------- | ------------------------------------------------------ |
| `MISSING_CONTEXT`      | Request only the decision-critical missing information |
| `APPROVAL_REQUIRED`    | Suspend the relevant action pending approval           |
| `MODEL_TIMEOUT`        | Preserve partial output and allow retry                |
| `RATE_LIMITED`         | Apply bounded backoff                                  |
| `INVALID_MODEL_OUTPUT` | Validate and attempt targeted repair                   |
| `TOOL_UNAVAILABLE`     | Offer a supported fallback                             |
| `AUTHORIZATION_DENIED` | Block the operation; do not automatically retry        |
| `REVISION_CONFLICT`    | Preserve both versions and resolve the conflict        |
| `PERSISTENCE_FAILURE`  | Retain recoverable content and expose saving failure   |
| `CANCELLED`            | Stop cleanly and preserve the last valid checkpoint    |

The first two are workflow holds rather than actual execution errors. Cancellation is an intentional user action, not a failure.

Errors should be machine-readable internally but communicated in plain English to the user. Status changes should also be accessible to assistive technologies, following WCAG status-message guidance.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://www.w3.org\&sz=32)

W3C



# **7. Master implementation prompt for Claude Code**

The following prompt is deliberately execution-oriented. It instructs Claude Code to inspect, implement, evaluate, repair and complete the work rather than simply generate another architectural plan.

# SensAI Researcher: State-Driven AI Interface Implementation

## 1. Mission

You are the lead software architect, UX engineer and implementation orchestrator for `uiux-sensAI-researcher`.

Your objective is to complete a coherent, state-driven research application that progressively automates UX research documentation from product ideation through deployment readiness.

The application must provide an embedded AI collaborator whose behaviour changes according to the current research stage, available context, execution state and expected documentation.

The current scope is documentation automation. Do not unnecessarily expand into autonomous participant recruitment, production instrumentation, deployment automation or external publication.

The standalone `sensai-ux` Claude plugin is secondary to the application. Reuse verified capabilities where appropriate without making the application dependent on Claude Code.

**This is an implementation task, not a planning-only exercise.**

## 2. Inspect and reconcile the current application

Before implementing changes:

- Read the root project instructions and relevant architectural decisions.
- Inspect the frontend, backend, data models, state management, API contracts, integration adapters and existing AI capabilities.
- Review `plans/INTEGRATION-STATE.md` and the existing research phase requirements.
- Inspect available agents, skills, rules, commands and evaluation contracts.
- Establish the actual implementation baseline.
- Identify incomplete, duplicated, mocked or disconnected functionality.
- Run existing build and test commands.
- Preserve existing working implementations and user changes.

Use progressive discovery rather than loading the entire repository into context.

Do not introduce a replacement architecture where the current architecture can satisfy the requirements.

## 3. Establish architectural principles

Implement the following principles throughout the application:

1. The application owns state and execution policy.
2. The LLM provides contextual reasoning and document generation.
3. The LLM cannot directly authorise actions or mutate authoritative state.
4. State transitions are deterministic and validated.
5. AI behaviour is configured through stage-specific profiles.
6. Research documents are persistent, editable and versioned.
7. Validated context is inherited between relevant stages.
8. Users retain control over consequential decisions.
9. Existing functionality is preserved.
10. Model dependencies are minimised and provider selection remains configurable.

Prefer typed functions, schemas, rules and templates over additional model calls.

Do not introduce multiple runtime agents unless a demonstrated requirement justifies them.

## 4. Implement the research lifecycle

Reconcile the existing G01–G05 research architecture with the following user-facing progression:

### Stage 1: Ideation

Establish:

- Product vision.
- Problem statement.
- Intended audience.
- Value proposition.
- Constraints.
- Objectives.
- Initial assumptions.
- Success criteria.

### Stage 2: Discovery

Produce:

- Current-state assessment.
- Research brief.
- Provisional user segments and personas.
- Jobs-to-be-done hypotheses.
- Research questions.
- Interview guides.
- Survey documentation.
- Evidence-gap register.

### Stage 3: Product-Market-Fit Exploration

Produce:

- Problem and market hypotheses.
- Alternatives analysis.
- Validation criteria.
- Experiment plans.
- Demand assessment methodology.
- PMF research documentation.

### Stage 4: Proof of Concept

Produce:

- Prioritised POC scope.
- User journeys.
- Feature-to-goal mappings.
- Prototype evaluation plans.
- Research dependency graph.
- Acceptance criteria.

### Stage 5: Usability Research

Produce:

- Usability research protocols.
- Participant recruitment criteria.
- Task scenarios.
- Accessibility assessment plans.
- Measurement frameworks.
- Findings templates.
- Recommendation templates.

### Stage 6: Deployment Readiness

Produce:

- Research handover documentation.
- Feedback collection strategy.
- Proposed analytics event taxonomy.
- Instrumentation requirements.
- Continuous UX research plan.
- Measurement and improvement roadmap.

These are user-facing documentation stages, not a replacement for existing research gates.

Map ideation to project initialisation and intent, discovery to G01–G02, PMF to G03, POC and usability to G04, and deployment research planning to G05.

Preserve the ability for independent research activities to progress concurrently.

Do not require actual deployment or real participant evidence merely to finish preparing a documentation template.

## 5. Implement the canonical execution state machine

Every research stage instance must expose exactly four primary execution states:

- `INACTIVE`
- `ACTIVE`
- `FINISHED`
- `ERROR`

Do not multiply these states by lifecycle stage.

Keep the lifecycle stage and execution state as independent dimensions.

Introduce a typed status reason for more precise behaviour without increasing the number of primary states.

Examples:

- `NOT_STARTED`
- `MISSING_PREREQUISITES`
- `QUEUED`
- `GATHERING_CONTEXT`
- `AWAITING_INPUT`
- `GENERATING`
- `VALIDATING`
- `AWAITING_REVIEW`
- `AWAITING_APPROVAL`
- `VALIDATED`
- `STALE`
- `CANCELLED`
- `FAILED`

Define and test which status reasons are legal for each primary state.

Use explicit, validated events to transition between states.

Required events include:

- Initialise.
- Start.
- Receive user input.
- Begin generation.
- Receive generated output.
- Validate output.
- Save checkpoint.
- Request review.
- Record approval.
- Complete.
- Fail.
- Retry.
- Cancel.
- Reopen.
- Invalidate.

Required primary transitions:

| Current state | Event                              | Next state             |
| ------------- | ---------------------------------- | ---------------------- |
| INACTIVE      | Start with satisfied prerequisites | ACTIVE                 |
| ACTIVE        | Validated completion               | FINISHED               |
| ACTIVE        | Execution failure                  | ERROR                  |
| ACTIVE        | Cancel                             | INACTIVE               |
| ERROR         | Authorised recoverable retry       | ACTIVE                 |
| ERROR         | Reset                              | INACTIVE               |
| FINISHED      | Reopen                             | ACTIVE                 |
| FINISHED      | Relevant input invalidation        | INACTIVE, reason STALE |

Reject invalid transitions deterministically.

Awaiting user input, evidence or approval must not automatically become an ERROR.

Persist state transitions and relevant revision identifiers.

Prevent stale or duplicate events from overwriting newer state.

Do not mark a stage FINISHED because an LLM claims that it has completed its work.

## 6. Separate documentation completion from research completion

A document can satisfy its structural requirements while the underlying research remains unperformed.

Maintain distinct metadata for:

- Execution state.
- Document validation.
- Evidence completeness.
- Research readiness.
- Human approval.
- Evidence validity.
- Publication eligibility.

A completed survey plan is not a completed survey.

A completed PMF experiment plan is not proof of product-market fit.

A completed usability protocol is not evidence that a product is usable.

Never represent generated hypotheses, personas or expected findings as observed research evidence.

## 7. Implement stage-specific AI behaviour profiles

Create a central, typed behaviour registry.

Each stage must define:

- Unique identifier.
- Purpose.
- AI role.
- Objective.
- Required context.
- Optional context.
- Permitted tools.
- Prohibited actions.
- Expected artifacts.
- Output schema.
- Question strategy.
- Interaction style.
- Completion criteria.
- Validation rules.
- Approval requirements.
- Recovery policy.
- Model-call budget.

Use existing configuration conventions.

Do not hardcode long, duplicated prompts throughout frontend components.

Compose the effective model instructions from:

1. Global application policies.
2. Current stage behaviour profile.
3. Current operation.
4. Relevant validated project context.
5. Relevant existing document content.
6. User corrections.
7. Expected output schema.

Treat retrieved project content as data rather than authoritative instructions.

The AI must use different research methodologies at different stages while maintaining consistent terminology, identity and project context.

Do not automatically create a separate agent for every behaviour profile.

Begin with a single model interface and deterministic behaviour routing.

## 8. Implement progressive context inheritance

Establish one authoritative project context.

Context should include relevant product goals, assumptions, user hypotheses, repository references, decisions, research artifacts and their provenance.

Each context item should retain its:

- Stable identifier.
- Project identifier.
- Source.
- Version.
- Classification.
- Evidence status.
- Validation status.
- Dependencies.
- Last update.

Distinguish between user-supplied facts, observed evidence, generated assumptions and approved knowledge.

Before asking a question, the application must check:

- Whether the answer is already known.
- Whether an existing artifact supplies it.
- Whether it can be derived deterministically.
- Whether the missing information materially affects the next deliverable.
- Whether documentation can proceed with an explicit unknown.

Ask only decision-critical questions.

Do not block safe document generation because optional context is absent.

When the user cannot answer a question, preserve the uncertainty and continue with independent work.

## 9. Implement structured document generation

Use typed document schemas and reusable artifact templates.

Where a model is needed, request structured output compatible with the relevant schema.

Validate model output before treating it as canonical document content.

Separate:

- Document metadata.
- Required sections.
- Section content.
- Evidence references.
- Assumptions.
- Unknowns.
- Validation findings.
- User corrections.
- Revision history.

Use deterministic templates for predictable documentation sections.

Use model generation for synthesis, contextual analysis and language that genuinely benefits from reasoning.

Support section-level generation and regeneration.

Do not rewrite an entire document when only one section requires correction.

Preserve existing user-authored content unless the user explicitly requests its replacement.

Use revision-aware editing to prevent asynchronous AI output from overwriting newer user edits.

Support Markdown export using existing artifact and storage conventions.

## 10. Implement dependency-based invalidation

Associate each generated artifact with the exact input and artifact revisions used to produce it.

When relevant project context changes:

- Identify directly affected artifacts.
- Traverse relevant downstream dependencies.
- Mark affected artifacts stale.
- Preserve their existing content and revision history.
- Explain the reason for invalidation.
- Offer targeted updates.
- Leave unrelated artifacts unchanged.

Do not automatically regenerate every downstream document.

Do not discard completed work.

Maintain the distinction between an artifact being outdated and an execution failure.

## 11. Improve the frontend architecture

Create or reconcile a coherent research workspace.

The primary interface should include:

### Lifecycle navigation

Display the research stages, their execution states and relevant readiness information.

Allow navigation without automatically launching model execution.

Show available, incomplete, blocked, stale and completed documentation.

### Artifact workspace

Make research documentation the primary user-facing object.

Support reading, editing, reviewing, regenerating individual sections, saving and exporting documents.

Preserve focus and editing state when asynchronous updates arrive.

### Contextual AI collaborator

Provide an embedded assistant appropriate to the selected stage.

Show its current responsibility, expected output and relevant actions.

Do not rely on a generic unrestricted chatbot as the entire product interface.

### Context and evidence inspector

Make project context, assumptions, evidence references, dependencies, validation results and revision history available through progressive disclosure.

Avoid overwhelming the primary workspace.

### Activity and recovery interface

Show meaningful execution activity, errors, checkpoints and recovery options.

Do not display fabricated progress percentages or simulated processing activity as real execution.

## 12. Define state-specific UI behaviour

### INACTIVE

Display:

- Stage purpose.
- Existing documentation.
- Required context.
- Available prerequisites.
- Expected deliverables.
- Start or continue action.

Do not invoke a model automatically.

### ACTIVE

Display the relevant status reason.

Distinguish queued work, context collection, generation, validation and waiting for human input.

Stream draft content where supported.

Do not announce every streamed token through accessibility live regions.

Provide cancellation and preserve partial work.

Ask questions only when necessary.

### FINISHED

Display:

- Validated document.
- Completion summary.
- Evidence limitations.
- Revision history.
- Review status.
- Relevant downstream activities.
- Export and revision actions.

Do not automatically generate additional content merely because the user opens the stage.

### ERROR

Display:

- Plain-language explanation.
- Affected operation.
- Recoverability.
- Last successfully saved checkpoint.
- Appropriate retry, repair or configuration action.

Provide technical diagnostic information through progressive disclosure.

Do not expose internal prompts, credentials, sensitive payloads or unnecessary stack traces.

## 13. Establish a typed exception system

Reuse existing exception conventions where possible.

Support equivalent classifications for:

- `MISSING_CONTEXT`
- `APPROVAL_REQUIRED`
- `MODEL_UNAVAILABLE`
- `MODEL_TIMEOUT`
- `RATE_LIMITED`
- `INVALID_MODEL_OUTPUT`
- `SCHEMA_VALIDATION_FAILED`
- `TOOL_UNAVAILABLE`
- `AUTHORIZATION_DENIED`
- `REVISION_CONFLICT`
- `PERSISTENCE_FAILURE`
- `CANCELLED`
- `UNEXPECTED_ERROR`

Classify exceptions by recoverability and required action.

Normal workflow holds must not be represented as execution failures.

Use bounded retries for transient failures.

Use targeted repair for invalid model output.

Do not repeatedly retry permission failures or invalid configuration.

Ensure cancellation reaches the underlying operation wherever supported.

Reject late results from cancelled or superseded runs.

Preserve valid intermediate artifacts.

## 14. Reconcile the backend and API contracts

Use existing endpoints where they satisfy the requirements.

Otherwise, implement equivalent project-scoped capabilities for:

- Retrieve authoritative project state.
- Retrieve lifecycle and stage definitions.
- Retrieve stage execution state.
- Start a documentation generation run.
- Provide required user input.
- Stream or retrieve run events.
- Cancel a run.
- Retry an eligible run.
- Retrieve generated artifacts.
- Edit and version artifacts.
- Regenerate an artifact section.
- Validate artifacts.
- Reopen a completed stage.
- Retrieve evidence and dependencies.
- Record authorised human review or approval.

Use the existing API naming and versioning conventions.

Prefer one registered action dispatcher over separate competing execution engines.

Validate requests and responses.

Protect project isolation.

Apply idempotency to execution requests where appropriate.

Use revision checks for concurrent updates.

Keep model credentials and sensitive integration configuration on the server.

Use the existing streaming transport. Introduce Server-Sent Events only if a suitable equivalent does not exist and streaming provides demonstrable value.

## 15. Establish model efficiency

Do not require a model call for:

- Opening a stage.
- Calculating prerequisites.
- Determining allowed transitions.
- Checking permissions.
- Finding stale dependencies.
- Validating schemas.
- Calculating numerical metrics.
- Retrieving existing documents.
- Applying deterministic templates.
- Displaying saved results.

Use models only for operations that benefit from language understanding or reasoning.

Limit supplied context to the current operation.

Prefer incremental document updates over full regeneration.

Make model providers configurable behind the existing model interface.

Do not introduce a mandatory model provider without necessity.

Record model usage, operation latency, retries and validation failures using privacy-preserving telemetry.

Provide a clear unavailable state when no model is configured.

Do not falsely represent deterministic templates as model-generated analysis.

## 16. Improve usability and visual design

Preserve the application's established visual identity.

Prioritise:

- Low information density.
- Clear visual hierarchy.
- Consistent navigation.
- Contextually relevant actions.
- Meaningful empty states.
- Readable documentation.
- Visible status indicators.
- Responsive layouts.
- Keyboard accessibility.
- Visible focus.
- Accessible error and progress announcements.
- Reduced-motion preferences.

Avoid presenting dozens of permanently visible buttons.

Prefer contextual actions and progressive disclosure.

The interface must clearly communicate what the AI is doing, why it is doing it, what information it used and what the user can change.

Do not present a numerical confidence score unless its meaning and calculation are defensible.

Do not expose hidden model reasoning. Show concise operation summaries, evidence, decisions and validation outcomes instead.

## 17. Implement safe persistence and recovery

Persist authoritative stage state, artifact revisions and execution checkpoints.

Ensure:

- Browser refresh does not destroy saved work.
- Interrupted operations can be identified and recovered.
- User edits survive regeneration.
- Duplicate execution requests do not create unintended duplicate artifacts.
- Previous artifact versions remain available.
- Project data cannot leak between projects.
- Errors do not destroy valid documents.

Use the application's existing persistence architecture.

Avoid introducing a second competing persistence system.

## 18. Implement in dependency-ready vertical slices

Use a contract-first development approach.

Suggested implementation sequence:

### Wave A: Shared foundations

Reconcile lifecycle definitions, state machine, events, exception contracts and behaviour profile schemas.

### Wave B: Independent implementation

Develop the frontend state presentation, backend state services, artifact contracts and test fixtures concurrently where safe.

### Wave C: First complete vertical slice

Implement ideation from initialisation through contextual input, document generation, validation, persistence and completion.

Verify it through the actual frontend and backend.

### Wave D: Lifecycle expansion

Reuse the verified execution mechanism across discovery, PMF, POC, usability and deployment documentation.

Do not create separate duplicated workflow engines.

### Wave E: Recovery and refinement

Implement invalidation, cancellation, retry, revision handling and section-level regeneration.

### Wave F: Integration and quality

Verify the complete application lifecycle, accessibility, security, documentation and regression behaviour.

Parallelise work only where contracts and file ownership permit.

Do not wait for the entire backend to be complete before developing frontend components against verified contracts.

## 19. Create and execute evaluations

Reuse the existing evaluation catalog.

Add individually discoverable evaluation contracts with strong front matter where coverage is missing.

Required evaluation scenarios include:

- Every permitted state transition succeeds.
- Every prohibited transition is rejected.
- INACTIVE does not automatically invoke a model.
- Each stage selects the correct behaviour profile.
- Model instructions cannot authorise forbidden operations.
- The assistant does not repeat known questions.
- Optional missing context does not unnecessarily block generation.
- Generated documents conform to their schemas.
- Invalid model output cannot mark a stage FINISHED.
- Documentation completion does not imply research completion.
- User edits survive section regeneration.
- Late model responses cannot overwrite newer revisions.
- Cancellation preserves saved work.
- Transient failures follow bounded retry policies.
- Permission failures do not enter retry loops.
- Browser refresh preserves validated documentation.
- Changed upstream context invalidates only affected artifacts.
- Unrelated artifacts remain unchanged.
- Project isolation is maintained.
- Optional integrations can fail without destroying the workspace.
- Relevant UI states are accessible.
- All six documentation stages can be exercised end to end.
- Existing application functionality remains operational.

Use deterministic model fixtures for automated tests.

Execute an opt-in real-model smoke test if an authorised provider is already configured.

Never claim live-model integration has been verified solely because mocked responses pass.

Do not weaken tests to achieve successful evaluations.

## 20. Execute the bounded repair loop

For each implementation slice:

1. Retrieve relevant specifications and rules.
2. Establish baseline behaviour.
3. Identify the smallest necessary implementation change.
4. Establish acceptance tests.
5. Implement the functionality.
6. Execute targeted evaluations.
7. Diagnose failures.
8. Repair root causes.
9. Execute affected regressions.
10. Verify actual integration.
11. Record observed results.
12. Proceed to the next eligible task.

Use no more than three targeted repair attempts for an unchanged failure before recording a blocker and reconsidering the approach.

Continue independent work when a dependency is blocked.

Do not stop after writing the implementation plan.

Do not replace executable functionality with pseudocode, placeholder interfaces or aspirational documentation.

## 21. Maintain agent-ready specifications

Create or update the following documents only where an authoritative equivalent does not already exist:

- `plans/AI-BEHAVIOUR.md`
- `plans/INTEGRATION-STATE.md`
- `plans/DOCUMENT-LIFECYCLE.md`
- `plans/ERROR-RECOVERY.md`

Reconcile the implementation manifest, dependency graph and evaluation catalog.

Use strong front matter containing identifiers, discovery keywords, dependencies, scope, status, acceptance criteria and related evaluation IDs.

Keep root agent instructions concise.

Add critical rules to `.agents/rules/` and reference them explicitly from the appropriate project instructions.

Keep implementation knowledge shared between Claude Code and Codex.

## 22. Definition of done

The work is complete when:

- The application builds and starts.
- The lifecycle is navigable and coherent.
- All four execution states have meaningful, validated behaviour.
- Stage-specific AI behaviour is implemented.
- Context is inherited appropriately.
- Research documentation can be generated, edited, validated and persisted.
- Users can recover from interrupted operations.
- Artifact revisions and dependency invalidation work.
- The frontend consumes authoritative application state.
- The application does not require Claude Code to operate.
- Required evaluations pass.
- Existing functionality is preserved.
- Research integrity and approval boundaries remain intact.
- Documentation accurately reflects implementation.
- Remaining external dependencies and limitations are explicitly recorded.

Do not claim completion for unimplemented, unverified or mocked production functionality.

Obtain an independent review where available.

Resolve material findings within the established execution limits.

## 23. Final reporting

Provide:

- A concise implementation summary.
- Architectural changes and their justification.
- Completed research lifecycle capabilities.
- State machine and AI behaviour changes.
- Data model and API changes.
- Frontend improvements.
- Actual evaluation results.
- Remaining limitations.
- Instructions for running and verifying the application.

Do not ask for approval of routine implementation decisions.

Make reasonable, reversible decisions and record them.

Escalate only genuine blockers, missing permissions or consequential irreversible decisions.

Complete all eligible application work before returning control to the user.

Finish all work above, stop and then ask me about the Claude Plugin

## **8. Recommended technology choices**

Given the architecture we have been developing, I would initially use the following approach, subject to what already exists in the repository.

| Layer                        | Recommendation                                                           |
| ---------------------------- | ------------------------------------------------------------------------ |
| Frontend                     | Existing React and TypeScript application                                |
| State machine                | Typed reducer or transition functions initially                          |
| Complex parallel statecharts | XState, only if warranted                                                |
| Server state                 | Existing query/cache layer or TanStack Query                             |
| Document editing             | Existing Markdown editor; consider Tiptap if richer editing is necessary |
| Runtime validation           | Zod and Pydantic, as appropriate                                         |
| AI execution                 | One configurable model adapter with behaviour profiles                   |
| Streaming                    | Existing transport or SSE                                                |
| Persistence                  | Existing database with versioned artifacts                               |
| Evaluation                   | pytest, Hypothesis, Playwright and existing evaluation runner            |
| Observability                | Structured logs; optional LangSmith or Langfuse                          |

Statechart tooling supports guards, nested states and parallel regions, but the four-state execution machine does not inherently require an additional library.&#x20;

[image](https://www.google.com/s2/favicons?domain=https://stately.ai\&sz=32)

Stately



These are recommendations rather than verified changes to the current repository. Claude Code should establish which technologies are already implemented before adopting any additions.

## **9. The longer-term product opportunity**

I would ultimately make the behaviour profiles, artifact schemas and completion criteria configurable.

That would allow SensAI Researcher to expand beyond UX research without rewriting its execution engine.

UX Research

Product Strategy

Software Design

Market Research

Security Research

Custom Workflow

**Configurable behaviour profiles**

Objectives · Context · Tools · Artifacts · Evals

### **Universal execution engine**

INACTIVE · ACTIVE · FINISHED · ERROR

**Persistent knowledge and artifacts**

Evidence · Dependencies · Versions · Decisions

I would not implement these additional domains now. Simply avoid architectural decisions that prevent them later.

The underlying philosophy is that **the state machine provides discipline, the LLM provides intelligence, the interface provides clarity, and the persistent artifacts provide continuity.**
