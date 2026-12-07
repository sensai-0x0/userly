# 08 · Mandatory LangSmith instrumentation

## Goal
Every LLM invocation and every observable model-backed tool invocation is traced. This includes specialist calls, supervisor advisors, MEA reflection, evaluator judges, CIA candidates, retrieval embeddings/rerankers where observable, structured-output retries, fallbacks, test runs and external model APIs. No raw provider client reachable outside approved adapters in production. Opaque external services expose their boundary call and provider metadata if available; do not fabricate internal spans or claim full internal coverage when unavailable.

## Integration patterns
| Invocation | Pattern |
|---|---|
| LangChain / LangGraph supported integration | Enable LangSmith tracing, use propagated context and tags; verify child runs |
| Direct OpenAI SDK | LangSmith `wrap_openai` with supported SDK versions |
| Other supported provider | Official wrapper/integration where available |
| Local model / custom HTTP / model-backed tool | `@traceable` or trace context with appropriate run type; normalise available usage/model metadata |
| External MCP or remote service | Trace outer tool call; propagate approved correlation headers/metadata if supported; instrument remote model call if under our control |
| Offline experiment / LLM judge | Separate trace project, experiment and evaluator identifiers |

```python
# Illustrative SDK usage; verify package versions and trace redaction configuration.
from langsmith import traceable
from langsmith.wrappers import wrap_openai
from openai import OpenAI

client = wrap_openai(OpenAI())

@traceable(run_type='chain', name='evaluate_candidate')
def evaluate_candidate(messages, model):
    return client.chat.completions.create(model=model, messages=messages)
```
This example is NOT a production-ready redaction gateway. Do not send raw sensitive messages to a tracing service; configure the supported input/output processors or hide/redact data before enabling export. Avoid duplicate spans when both native integration and wrapper trace the same provider call. Maintain per-project allowlist of provider/client paths.

## Environment and secrets
Use secret manager/CI injection for `LANGSMITH_API_KEY`, provider keys and database credentials; `LANGSMITH_TRACING=true`, `LANGSMITH_PROJECT` set per runtime role/environment. Confirm actual SDK env names, region/workspace, endpoints and retention. Keep secrets out of repository, prompts, traces and event payloads. Proposed projects: `<project>-production`, `<project>-metacognition`, `<project>-experiments`, `<project>-calibration`. Project naming is not an access-control boundary by itself; enforce workspace/role and tenant access policies.

## Trace contract
Capture execution_id, task_id, correlation_id, trace/run refs, agent/workflow/node id and version, prompt/config/model/provider version, policy version, evaluator/dataset version, origin (production/evaluation/experiment/calibration), decision reason code, token usage (when reported), cost method, duration, errors, retries, outcome status and data classification. Link asynchronous executions through correlation/causation refs; do not require fake parent spans across processes. Do not record credentials or unrestricted customer records. Record concise decision summaries and observable evidence, not private reasoning.

## Reliability and coverage
Instrument attempted calls including errors/cancellations. Reconcile local invocation ledger against exported traces; distinguish attempted, exported, delayed, redacted and unavailable. Trace export failure must be observable; use bounded retries and approved safe telemetry buffer if supported. Do not silently disable observability. For experiments/promotion, incomplete required evidence blocks promotion. For production, project policy chooses degraded mode with safe local audit or fail-closed for sensitive operations. Do not leak prompts through fallback logging. Track uninstrumented-call count, export lag and trace completeness. All controlled model call sites must be covered; successful export is monitored rather than guaranteed by decorator alone.

## LangSmith evaluation integration
Use online evaluators for permitted sampled production traces; attach structured feedback with rubric version and provenance; convert curated failures and representative successes into versioned offline dataset examples. Use SDK comparative evaluation with pinned dataset/model/rubric and experiment metadata. Calibrate LLM judges against independent labels. Separate trace project and trigger filtering for evaluation-origin runs to avoid recursion. Retain critical business events and governance decisions in application database, not solely in LangSmith.

## Tests
Fake provider call at each approved adapter produces exactly the intended logical model run and parent context (including async/fallback/error). Test secret and PII redaction, missing API key, exporter outage, partial usage, opaque external tool, project attribution and separate evaluator traces. CI scans for direct client bypass and verifies integration with an authorised test workspace where available. Use synthetic fixtures only for trace export tests.

## Reflective Self trace lineage
Every reflection run links to the source trace(s), reflection ID, evidence set digest, evaluator release, rubric, policy and previous self-model revision. Calibration traces must carry separately issued authorisation ID and frozen target; a reflection-origin event is advisory, never a calibration trigger. For managed online LLM judges, verify observable run/feedback linkage and document any provider-internal coverage limits. Do not claim access to unobservable calls; where complete instrumentation is mandatory and unavailable, use a controlled locally instrumented judge instead. Filter automations by origin and required feedback presence, not presumed order of webhook and scoring execution. Reference: https://docs.langchain.com/langsmith/online-evaluations-llm-as-judge and https://docs.langchain.com/langsmith/evaluation-types.
