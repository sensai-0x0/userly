---
id: USR-BIFROST-PLAN-001
status: proposed-awaiting-approval
reviewed: 2026-12-07
owner: application-architecture
base_branch: develop
keywords: [bifrost, model-gateway, ports-adapters, langgraph, langsmith, provider-selection]
---
# Userly | Bifrost integration plan

## 0. Read first

This is an additive proposal based on the supplied Userly tree and earlier architecture, not an inspection of current source code or a tested integration. No existing architecture or repository content has been modified. Ask before changing approved content, scope, architecture or requirements. See MASTER_PROMPT.md for governance and execution. Preserve all data and functionality; work in a new branch from develop in an isolated worktree; commit each verified block; push only the new branch at the end if authorised. Do not modify sensai-ux. The suggested target is Option C: retain the existing application intelligence port and use Bifrost as a replaceable infrastructure adapter.

## 1. Research findings and decision

Official documentation describes an OSS Go gateway supporting unified inference, virtual keys, routing, fallback, usage, observability and multiple provider formats. Enterprise features (including clustering, adaptive routing and advanced identity/security) are not prerequisites. The HTTP release list displayed v2.8.0 during review; this is a candidate to investigate, not a security certification or a deployment pin. Verify the selected stable tag, exact image digest, licence, compatibility and advisories at execution time. Version 2.0 announcement dated Sep 15 2026 indicates substantial recent development. See sources S01–S12 below.

External review: TrueFoundry's October 19 2026 test (conducted September 21) measured 2–6 ms median overhead on 1 vCPU/2 GB with mock upstreams; at high loads p99 and memory became constraints. It is a competitor, not neutral consensus. Compare with vendor's internal-pipeline figure only with the measurement boundaries intact. Userly needs its own representative long document and concurrent stream tests. S08.

A hands-on evaluator reported OpenAI/Anthropic success through the same endpoint and good telemetry, but longer-session failures. Its failover test did not establish automatic fallback. Treat historical timeout/cancellation findings as tests, not proof a chosen release is defective. S09. Creator-led Reddit promotion is weak independent evidence; full discussion could not be accessed. S10. December public issues #10755 (stream duplication), #10804 (Ollama catalogue), #10805 (forced tool-choice) and #10785 (OpenRouter translation) are concrete regression candidates, not verified failures of every release. S11. July and September 2026 security advisories cover SSRF and RCE in specific configurations. Verify affected/fixed versions and disable unnecessary surfaces. S12. No runtime benchmark or live provider requests executed in this review.

## 2. Logical architecture and authority

```mermaid
flowchart TD
    UI[User / events] --> API[Application commands]
    API --> CORE[Deterministic domain and LangGraph]
    CORE --> PORT[Application intelligence port]
    PORT --> POLICY[Task policy and output validation]
    POLICY --> ADAPTER[Bifrost adapter]
    POLICY --> FIXTURE[Fixture adapter]
    ADAPTER --> BF[Bifrost OSS]
    BF --> A[Approved provider A]
    BF --> B[Approved provider B]
    BF --> C[Approved local model]
    CORE --> STORE[Authoritative artifact / state repository]
    POLICY -. metadata .-> TRACE[LangSmith]
    BF -. request and trace IDs .-> TRACE
```

Graph uses only the task contract; application policy determines permitted capability, data class, consent, budget, deadline, and approved route set. Bifrost executes protocol translation, configured retry/fallback, credentials and metering. It may choose only within a task's preauthorised route set. Do not independently define conflicting routing in both layers. A provider choice is a preference, not permission. Use a server-side virtual key or route profile whose allowed models are a subset of the application-authorised set, including each fallback. Do not use wildcard provider/model access by default. Bifrost routing rules can override weighted virtual-key selection, so explicitly test effective rule precedence and deny unauthorised routes; do not rely on post-response inspection to prevent leakage. S03/S04.

Userly owns domain gates, task definitions, schema/version, artifact validity, context and revision, budgets for whole runs, user authorisation and durable audit. Bifrost owns upstream retry/key rotation within the approved budget and actual routing; gateway adapter normalises responses. LangGraph owns execution coordination/checkpoints, not domain truth. LangSmith owns trace/evaluation records, not state. Same four execution states remain: INACTIVE, ACTIVE, FINISHED, ERROR. Readiness, approval, and staleness remain separate.

## 3. Provider-neutral contract (illustrative, reconcile existing)

```typescript
interface IntelligenceRequest {
  taskId: string;
  projectId: string;
  runId: string;
  operationId: string;
  contextRevision: string;
  // no raw provider/model, credentials or arbitrary tools
}
interface IntelligenceResult<T> {
  candidate: T;
  executionId: string;
}
interface IntelligencePort {
  execute<T>(request: IntelligenceRequest, signal?: AbortSignal): Promise<IntelligenceResult<T>>;
}
```

The server registry maps taskId to a typed schema (prefer task-to-result generics instead of caller-selected T in actual code), prompt/profile version, allowed tool set, capability requirements, maximum input/output, route class, privacy and budget. Context resolved from authorised project revision, minimised and classified before egress. A separate internal receipt records requested and actual provider/model, route/profile revision, schema version, attempt/request IDs, fallback status, timing, usage and error classification. Store receipt with candidate/accepted artifact lineage; do not put credentials, raw provider-native thinking blocks or sensitive prompts into graph checkpoints. Unknown usage/actual route remains unknown; quarantine mismatches; never fabricate usage.

```typescript
// illustrative node factory: injected at composition, not imported from SDK
function createBriefNode(intelligence: IntelligencePort) {
  return async (state: ResearchState) => {
    const result = await intelligence.execute<ResearchBrief>({
      taskId: 'research.generate_brief',
      projectId: state.projectId, runId: state.runId,
      operationId: state.operationId, contextRevision: state.contextRevision
    });
    return { candidate: result.candidate, executionId: result.executionId };
  };
}
```

Use stable operationId from durable command state, not a random value on each graph retry. Gate/commit nodes validate evidence references, current revision and cancellation transactionally before promoting an artifact; candidate remains untrusted. The model never grants approval. The graph does not select provider or import Bifrost. For Python worker, inject an authenticated client of Userly's versioned internal intelligence API, not a second independent routing policy. LangGraph nodes accept functions; no mandatory LangChain model object. S13. LangChain model wrappers are optional inside the adapter. Use installed library version and integration docs to verify API signatures.

## 4. Infrastructure adapter and routing

Illustrative wire call inside adapter ONLY (not a full implementation). Verify selected release supports the path and schema. Bifrost docs support canonical `/v1/chat/completions`, and LangChain drop-in `/langchain` (S02/S05).

```typescript
const response = await fetch(`${baseUrl}/v1/chat/completions`, {
  method: 'POST', signal,
  headers: { 'content-type': 'application/json',
    authorization: `Bearer ${scopedVirtualKey}`, 'x-request-id': operationId },
  body: JSON.stringify({ model: authorisedRoute.primary,
    messages: normalizedMessages,
    response_format: validatedResponseFormat,
    ...(authorisedRoute.fallbacks.length ? { fallbacks: authorisedRoute.fallbacks } : {}) })
});
// Map status and headers, parse response, validate task schema, persist receipt.
```

Check whether the selected route supports response_format and the exact requested schema; reject unsupported capabilities before dispatch. Use provider/model IDs only at adapter/composition boundary. Avoid forwarding arbitrary caller headers or extras. `x-request-id` is correlation, not upstream idempotency. Persist actual route from response headers (S06); compare against approved set. Inspect Bifrost logs/attempt trail for full attempt detail if available. Never trust requested provider as served provider. Example Userly-owned routing config, not Bifrost-native configuration:

```yaml
revision: route-v1-example
profiles:
  research.standard:
    primary: providerA/approved-model-A
    fallbacks: [providerB/approved-model-B]
    capabilities: [structured-output]
    data_class: synthetic-only
  research.local_only:
    primary: ollama/approved-local-model
    fallbacks: []
    data_class: local-only
```

These identifiers are placeholders, not real approved models. Validate catalogue and key scopes against pinned release. Logical alias can be maintained in Userly so graph stays unchanged. Bifrost key aliases are provider/key-specific and should not be confused with a universally portable cross-provider model alias. For first slice, pin one route with no fallback. Add explicitly ordered eligible fallback after testing. When user changes model preference, server authorises it and applies to future runs; freeze route-set revision for existing runs. No mid-run silent policy edits. Fallback may select a different model within that immutable allowed set; this is not a policy change. Record actual model for every invocation.

### Switching guarantees and limitations

- Switch between runs via config, never graph code. During a request only preapproved fallback is allowed, before substantive output is delivered. If partial output/tool events already emitted, terminate attempt and preserve draft as incomplete; never splice two providers' streams. Retry from valid checkpoint with new attempt ID after recovery policy permits.
- Identical contract and valid shape, not identical reasoning or text. Provider may observe its own request; abstraction is for the graph and callers, not invisibility from provider/telemetry. Do not replay provider-native signed reasoning, opaque state or incompatible tool IDs across providers. Normalise durable messages to portable content; reconstruct tool results from application records. Treat stateful upstream threads as pinned to compatible provider or explicitly restart from portable context.
- Tool proposals are not tool execution. Existing Userly tool dispatcher owns approvals/idempotent effects; disable Bifrost MCP agent mode and automatic tool execution. No fallbacks after external effects that cannot be safely replayed. Do not switch embedding model within an existing vector index; separate index/migration if approved (out of initial scope).
- Bifrost handles upstream retries; disable automatic SDK/graph model retries unless a shared global attempt budget explicitly accounts for them. Application owns overall timeout, cancellation, schema-repair limits and idempotent writes; bounded retries for transient transport only with careful accounting. Never retry app authorisation denial. Bifrost may rotate failed upstream credentials; test distinction from application denials. Schema-repair is a separate model operation, not unbounded fallback. S04.

## 5. Deployment and privacy

Start with one private OSS container, dedicated config/log storage separate from Userly, health `/health`, internal network only; admin access separately restricted. Image `maximhq/bifrost:<approved-tag>@sha256:<verified-digest>` is a placeholder; do not run until resolved. Port 8080, persistent `/app/data` documented. Run as documented non-root user; mount only required paths, use resource caps, restrict egress to approved providers, block metadata/private destinations except explicit local inference endpoint. TLS for nonlocal traffic. Do not expose admin dashboard through public ingress; restrict caller headers, disable unauthorised logging override headers, protect secrets; virtual keys scoped per environment/policy. Store keys in approved secret injection, never in Git, browser, graph checkpoints or logs. OSS SQLite single process; do not assume live config sync or HA clustering. Health check is readiness, not provider availability. S05.

Initial defaults: no MCP, agent gateway, custom plugins, remote tools, semantic caching, or automatic complexity routing. Do not enable unused connectors. Set metadata-only content logging in gateway and independently disable content exports in each connector; verify no headers can loosen policy. Global `client.disable_content_logging` is not sufficient for connectors. S07. Also redact traces for LangSmith before export; default to local metadata only until approved. Use only synthetic data for initial live tests. Local-only route must not fall back to hosted model or export raw content. No new data residency or retention promises without validation.

Preserve original adapter, database and model settings for rollback. Back up Userly state and Bifrost config/log volume and encryption key securely; test restore in separate environment. Upgrading a Bifrost image may migrate storage; reverting image alone does not revert database. S05. No production migration or deployment in scope unless user explicitly approves.

## 6. Observability and evaluation

For each authorised model invocation, instrument Userly intelligence operation using existing LangSmith tracing layer (custom run/span, redacted input/output; no duplicate auto-trace leaks). Correlate graph run -> task execution -> gateway request -> provider attempt(s) using stable IDs, W3C traceparent when supported, Bifrost request and trace response headers. Use actual served model from headers, not preference. Do not assume LangSmith trace ID and Bifrost trace ID are identical; store mapping or bridge via tested propagation. Gateway-only metrics cannot replace research-specific trace/quality evaluation. Record model/version, profile, schema, candidate revision, token usage when available, timing, attempt count and error classification. Enable exports only after approval. Do not change application state on telemetry outage. Maintain privacy-safe local audit and distinguish unobserved usage. S06/S07/S14.

Run deterministic fixture tests first. Model-specific live contract tests require approval and budget; benchmark direct existing adapter vs Bifrost with same synthetic inputs, concurrency and model, recording p50/p95/p99 TTFT/total time, memory, error and cancellation rates. Set measurable thresholds with user before production cutover; do not fabricate targets or results. Evaluate all six lifecycle documentation stages and preserve G01–G05 gate semantics. Use actual test runner and versioned evaluation catalog. Suggested IDs:

| ID | Required oracle |
|---|---|
| BF-E01 | No provider SDK/config imports in graph/domain/frontend; only authorised composition/adapter uses provider transport |
| BF-E02 | Same graph source/compiled topology and task works through fixture and two eligible routing profiles; no provider branch in graph |
| BF-E03 | Each selected provider/model supports schema, stream and tool behaviour needed for task; unsupported requests rejected before egress |
| BF-E04 | Upstream eligible failure before output recovers through only approved fallback; actual model and attempt recorded |
| BF-E05 | Partial stream fails without splicing or duplicate output; cancellation rejects late results |
| BF-E06 | Application denial, exhausted budget, local-only or disallowed provider cannot egress/fallback |
| BF-E07 | Global deadlines, bounded attempts and schema-repair budget enforced; no retry multiplication |
| BF-E08 | Restart/resume cannot double-commit artifact or duplicate external tool effect; existing revision checks preserved |
| BF-E09 | Invalid schema, fabricated evidence or stale revision cannot promote artifact or mark FINISHED |
| BF-E10 | All four execution states and independent research gate semantics remain correct |
| BF-E11 | Redacted correlated LangSmith/local metadata and actual served route; no secrets or raw private content in logs/traces |
| BF-E12 | Gateway unreachable leaves deterministic document operations usable, no hidden direct-provider bypass |
| BF-E13 | Backups restored, row/ID/revision/evidence/approval invariants match baseline; no data loss |
| BF-E14 | Pinned image, advisories, private network, least privilege, disabled unnecessary surfaces and header overrides verified |
| BF-E15 | Synthetic workload performance meets agreed limits; no OOM/connection leak at target concurrency |
| BF-E16 | Original application regression suite, clean checkout and rollback smoke test pass |
| BF-E17 | Remote feature branch SHA matches local HEAD after authorised final push |

## 7. Work blocks and dependency gates

Each block: read relevant existing specs -> verify scope -> implement minimum change -> execute relevant tests -> inspect diff and preservation -> commit with meaningful message -> record actual evidence and SHA. No empty success commits or test weakening. Ask before substantive scope changes. Independent blocks may run concurrently after shared contracts are stable, with explicit write ownership; final commits must remain coherent on the feature branch.

| Block | Dependencies | Work / owner | Exit criteria |
|---|---|---|---|
| BF-00 | approval | Architect: inspect repository, imports, configs, baseline, backups and worktree from develop | approved baseline SHA, recovery verified; inventory and baseline committed |
| BF-01 | BF-00 | Architect + eval: reconcile existing model port, task contracts, ownership and fixtures | approved contract and architecture tests BF-E01/02 |
| BF-02 | BF-01 | Infra: pin release/digest, isolated OSS deployment, scoped virtual keys, logging controls | BF-E14; health, restart, configuration persist, no secrets committed |
| BF-03 | BF-01, BF-02 | Backend: thin Bifrost adapter, response/error normalization, config and fixture parity | BF-E03/07/12; existing adapter remains available |
| BF-04 | BF-03 | Graph: dependency injection, one ideation/discovery slice through unchanged domain gates | BF-E02/08/09/10; deterministic path unchanged |
| BF-05 | BF-04 | Backend + eval: allow-listed switching, streaming, retry, cancellation and recovery | BF-E04/05/06/07; synthetic fault-injection evidence |
| BF-06 | BF-03 | Observability: redacted traces, metadata, cost and correlation | BF-E11; privacy verified; may parallel BF-04/05 |
| BF-07 | BF-05, BF-06 | Eval + data: all stages, regression, performance and restore/rollback rehearsal | BF-E13/15/16; independent review, approval to cut over |
| BF-08 | BF-07 | Orchestrator: reconcile docs with actual implementation, final review and push | all required gates pass, commits reviewed, BF-E17 if authorised |

Optional retirement of legacy adapters is a separate user-approved cleanup after migration parity. Do not remove original path merely because Bifrost starts. Rollback switches composition to existing adapter or fixture under original policy, not a silent fallback to unapproved egress. Preserve new artifact revisions and receipts; no destructive restoration over newer data. Test rollback using copied state; seek approval for any live restoration. If cutover blocked, leave old path active and report.

## 8. Candidate directory mapping (not mandatory moves)

```text
packages/
  application-core/       # intelligence task definitions and domain policy
  contracts/              # provider-neutral request, result and errors
  model-gateway/          # existing port/gateway; retain name if canonical
    src/adapters/bifrost.ts
    src/adapters/fixture.ts
    src/telemetry/langsmith.ts
  agent-runtime/          # graph nodes import application port only
apps/api/                 # composition and internal API for worker if needed
infrastructure/model-gateway/ # pinned deployment and safe config templates
config/models/            # versioned approved task routing preferences
  routing.yaml
  catalogue.yaml
evals/intelligence/       # new BF evaluation contracts
tests/architecture/       # dependency boundary checks
```

Inspect server/model-gateway.ts, server/model-provider.ts, llm-provider-contracts.ts, llm-adapters.ts, llm-task-registry.ts, llm-stream.ts and existing tests first. Reuse, do not duplicate. No new framework, package, Python worker, database migration or directory move just to match illustrative tree. Record exact actual paths after discovery.

## 9. Sources and evidence limits

- S01 official overview: https://docs.getbifrost.ai/overview ; OSS / enterprise scope.
- S02 LangChain SDK: https://docs.getbifrost.ai/integrations/langchain-sdk ; Python and JS endpoints.
- S03 routing rules: https://docs.getbifrost.ai/providers/routing-rules ; model aliases https://docs.getbifrost.ai/providers/aliasing-models ; governance https://docs.getbifrost.ai/providers/provider-routing .
- S04 retry/fallback: https://docs.getbifrost.ai/features/retries-and-fallbacks .
- S05 runtime contract: https://docs.getbifrost.ai/deployment-guides/runtime-contract .
- S06 headers: https://docs.getbifrost.ai/providers/response-headers .
- S07 privacy: https://docs.getbifrost.ai/features/observability/content-logging .
- S08 competitor benchmark: https://www.truefoundry.com/blog/bifrost-ai-gateway-review (Oct 19 2026).
- S09 external evaluation: https://r-eehan.github.io/bifrost-product-evaluation/ .
- S10 creator-led community post (only search excerpt accessible): https://www.reddit.com/r/ClaudeAI/comments/1qb6425/why_we_built_bifrost_after_using_litellm_54x/ .
- S11 project activity: https://github.com/maximhq/bifrost/releases ; https://www.getmaxim.ai/bifrost/blog/bifrost-v2-0-is-here ; https://github.com/maximhq/bifrost/issues/10755 ; https://github.com/maximhq/bifrost/issues/10804 ; https://github.com/maximhq/bifrost/issues .
- S12 security: https://github.com/maximhq/bifrost/security .
- S13 LangGraph overview and API: https://langchain-ai.github.io/langgraphjs/ ; https://github.com/langchain-ai/docs/blob/main/src/oss/langgraph/graph-api.mdx .
- S14 LangSmith evals: https://docs.langchain.com/langsmith/evaluation-types .

Documentation is moving quickly. Reopen version-specific docs and advisories at implementation time. No actual repository inspection, live gateway execution, provider credentials, or production tests have been performed. All paths, example contracts and policy selections require reconciliation and user approval; no changes to existing specifications are authorised by this document alone.
