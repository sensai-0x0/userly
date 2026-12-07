# Metacognitive Agent Framework (MAF)

**Status:** Proposed implementation specification, v0.3.0. **Target:** Any authorised agent system, initially Python/LangGraph; Userly is a reference integration, not a dependency. **Audience:** Architects, coding agents, evaluators, security reviewers and maintainers.

## Mission
Incrementally improve agent outcomes by observing executions, evaluating them, developing evidence-backed knowledge about the system and the evaluator itself, testing small improvements, and promoting only independently validated changes. Keep the customer's task separate from learning about how the system performs that task. A functional self-model is a versioned description of measured capabilities and limitations, not consciousness, subjective experience, or access to hidden model reasoning.

## Invariants
- ADR-001 Hybrid Activation: user objective and explicit policies bound specialist activation; proposals and events are not authorisations.
- ADR-002 Intelligence on Demand: deterministic routing, permissions, scheduling, checks and budgets; LLM judgment only when needed.
- Preserve independent workflow input/output, state, evaluation and outcome contracts.
- Trace every LLM invocation, including evaluators, embeddings where applicable, candidate models and reflection, through LangSmith or a controlled adapter that reports the observable call. No silent uninstrumented model path. Do not invent provider-internal spans or token data.
- The metacognitive evaluator may observe, diagnose, recommend independent calibration and revise provisional knowledge within already authorised reflection jobs. ADR-004 Reflective Self (Option B) is accepted: recommendations cannot initiate experiments, grant evaluation authority or change operational capabilities. It cannot grant itself rights, alter its evaluation standard, or publish production changes. Independent governance and release service own promotion.
- Separate product/domain knowledge, system performance knowledge and operational release configuration; project isolation by default.
- Every claim, learning, proposal and release has provenance, version, scope, and explicit epistemic status. Failed experiments are learning too.

## Read order and file map
| File | Purpose | Depends on |
|---|---|---|
| architecture/01-doctrine.md | Agent purpose and architectural rules | README |
| architecture/02-authority.md | Rights, escalation and governance | 01 |
| architecture/03-graphs.md | Supervisor, main, MEA and improvement graph interaction | 01–02 |
| architecture/04-communication.md | Typed contracts, events, failure handling | 02–03 |
| architecture/05-epistemic-memory.md | Claim lifecycle, uncertainty, project memory | 01–04 |
| architecture/06-self-model.md | Introspection, evaluator calibration, self-model | 02, 05 |
| architecture/07-improvement-loop.md | Incremental experiments and promotion | 03–06 |
| implementation/08-langsmith.md | Trace every observable LLM call; evaluation infrastructure | 04 |
| implementation/09-evaluation.md | Evaluation criteria, datasets, quality gates | 05–08 |
| implementation/10-project-integration.md | Project-agnostic adapters and onboarding | 01–09 |
| implementation/11-delivery-plan.md | Phased prompts, dependencies, exit criteria | 01–10 |
| implementation/12-verification.md | Acceptance tests and worked Userly example | 01–11 |
| templates/PROJECT_PROFILE.md | Fill-in project-specific contract | 10 |
| templates/AGENT_PROFILE.md | Fill-in agent capabilities and evaluation contract | 10 |
| templates/REFLECTION_RECORD.md | Structured evidence-backed reflection | 05–06 |
| templates/IMPROVEMENT_PROPOSAL.md | Experiment and promotion handoff | 07 |
| templates/DECISION_REGISTER.md | Accepted vs proposed decisions | All |
| architecture/ADR-004-reflective-self.md | Accepted authority decision; normative | 02, 06 |
| implementation/13-reflection-runtime.md | Graph state, routing, bounded introspection, persistence | 03–06, 08 |
| implementation/14-epistemic-contracts.md | Record schemas, state transitions and write policies | 05–06 |
| implementation/15-calibration-and-handoff.md | Independent calibration, proposal lifecycle and CIA interface | 07–09 |
| implementation/16-security-and-tests.md | Authority isolation and detailed verification matrix | 12–15 |
| implementation/17-agent-delivery-prompts.md | Incremental coding-agent work packages | 11, 13–16 |
| templates/CALIBRATION_RECOMMENDATION.md | Advisory calibration request | 15 |
| templates/SELF_MODEL.md | Project-scoped functional self-model | 06, 14 |

## How to consume this package
Read in order; do not begin production code until an existing repository audit and project profile have been completed. Implement phases in 11, first with fake model and event adapters; run acceptance tests in 12. Markdown is a specification, not executable authority. Enforce permissions in application code, infrastructure, database and release pipeline.

## Technology baseline (proposed, configurable)
Python 3; Pydantic boundary validation; LangGraph StateGraph, Send, Command; LangSmith SDK/integrations; PostgreSQL transactional outbox and durable records; durable checkpoints; independent worker roles; existing CI and isolated experiment runner. Keep storage and execution behind adapters. No requirement for Kafka, a graph database, or multiple services initially.

## Documentation references
- LangGraph graph API: https://docs.langchain.com/oss/python/langgraph/graph-api
- LangGraph subgraphs: https://docs.langchain.com/oss/python/langgraph/use-subgraphs
- LangGraph persistence: https://docs.langchain.com/oss/python/langgraph/persistence
- LangSmith tracing: https://docs.langchain.com/langsmith/observability-quickstart
- LangSmith custom instrumentation: https://docs.langchain.com/langsmith/annotate-code
- LangSmith evaluation concepts: https://docs.langchain.com/langsmith/evaluation-concepts
- LangSmith online evaluators: https://docs.langchain.com/langsmith/online-evaluations-llm-as-judge

## Limitations
This is a design package, not a repository audit or implemented system. Examples are pseudocode or illustrative data. Verify installed package versions, actual project structure, provider instrumentation, retention, privacy, data residency and CI before implementation. No measured performance improvement is claimed. Reflective Self is accepted. Human production promotion, the separate worker topology, storage implementation and exact experimentation categories remain proposed defaults. Independent calibration is mandatory for validated claims about evaluator reliability; its execution requires separately granted authority.

## v0.2.0 change summary
ADR-004 accepted (Reflective Self). Adds eight Markdown files, revises the existing authority/communication/memory/evaluation specifications and adds 20 unexecuted acceptance tests and five delivery prompts. Previous v0.1.0 archive preserved. No project repository code changed.

## v0.3.0 consolidated handoff
Start with [CONTINUATION.md](CONTINUATION.md) on return and [AGENTS.md](AGENTS.md) for coding-agent entry. [Architecture map](architecture/00-system-map.md), [decisions](handoff/DECISIONS.md), [open questions](handoff/QUESTIONS.md) and [progress ledger](handoff/PROGRESS.md) supplement the original 26 files. Implementation files 18–20 detail execution, upstream product feedback and independent CIA authority. No new user decision is inferred. No repository code or runtime tests were executed.
