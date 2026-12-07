# 10 · Project-agnostic integration and project-specific identity

## Architecture
The framework core owns contracts, evaluation policy enforcement, graph factories, message transport adapters, epistemic lifecycle, reflection and experiments. The project owns its objectives, workflows, terminology, tools, data classification, quality rubrics and approval policies. Never embed Userly-specific requirements in the core.

```text
framework/
  contracts/  orchestration/  metacognition/  improvement/
  epistemic/  evaluation/  communication/  telemetry/  governance/
projects/<project_id>/
  PROJECT_PROFILE.md  project-policy.yaml
  agents/<agent_id>/AGENT_PROFILE.md
  adapters/  rubrics/  fixtures/  datasets/  baselines/
  approved-manifests/  tests/
```

## Adapter interfaces (conceptual)
- AgentRegistry: resolve metadata, input/output schemas and versioned invocation factory.
- ExecutionAdapter: invoke an authorised graph or external agent, return structured outcome and trace refs.
- TraceAdapter: capture/resolve redacted observations, reconcile coverage.
- EvaluationAdapter: evaluate deterministic criteria and traced semantic criteria; provide label provenance.
- KnowledgeRepository: append/retrieve scoped versioned claims, evidence and self-model deltas; optimistic concurrency.
- EventTransport: transactional publish, lease/receive, receipt, retry and replay.
- ExperimentRunner: run isolated candidate/baseline against dataset with no live side effects.
- PolicyEngine/ReleaseAdapter: enforce authority and verify approved manifest; deployment separate from optimiser.

## Onboarding sequence
1. Inventory current graph topology, agents, provider calls, integrations, artifacts, workflows and persistence. Record real versions; do not assume Python if existing project uses another runtime.
2. Fill PROJECT_PROFILE and individual AGENT_PROFILE templates; select domain metrics and non-negotiable invariants; document current known failure modes and data policies.
3. Map existing interfaces to canonical contracts via adapters; preserve business logic. Register only actual supported workflows.
4. Instrument all controlled LLM/tool paths in LangSmith and run synthetic trace coverage tests. Baseline deterministic metrics before enabling reflection.
5. Add MEA in observation-only mode; collect representative successes and failures; obtain independent labels and calibrate.
6. Enable bounded diagnostic proposals; evaluate false alarms, evidence coverage and cost.
7. Enable approved sandbox experiments, held-out validation and human promotion; monitor release and rollback.
8. Keep a project-specific functional self-model and knowledge namespace. Cross-project insights remain provisional until independently shown applicable and authorised.

## Integration examples
| Project | Domain outcome | Example epistemic question | Improvement target |
|---|---|---|---|
| Userly | Evidence-backed research / requirements | Which source supports this assumption? | Reduce unnecessary market routing LLM calls |
| QA automation | Reproducible test results | Which failure is product defect vs flaky environment? | Improve retry classifier |
| Customer support | Accurate authorised resolution | Which policy version supports this answer? | Improve retrieval precision |

These are examples only. A project must define its own acceptance rubric; shared learning never overrides local policy.
