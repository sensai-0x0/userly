# RF-04 — Model gateway (Bifrost behind the existing facade)

| Field | Value |
| --- | --- |
| State | **ACCEPTED** on evidence (coordinator, under RD-09). The live Bifrost and LangSmith smoke tests are deferred to staging with owner approval. |
| Branch | `feat/model-gateway-bifrost` from `develop` `95cb980` |
| Decisions applied | RD-03 (provisional): Bifrost is a *transport* adapter behind `server/model-gateway.ts`, not a competing gateway. RD-04 (provisional): trace export is metadata only and needs `USERLY_TRACE_EXPORT_APPROVED=true`. |

## Ownership (ADR 0006 preserved)

| Concern | Owner |
| --- | --- |
| Profiles, task routing, tenant and data-class admission, budget reservation, deadlines, the single retry loop, receipt verification and usage accounting | Userly gateway (unchanged) |
| Provider transport and provider credentials | Bifrost (`LLM_TRANSPORT=bifrost`). Userly sends at most a Bifrost virtual key; `ANTHROPIC_API_KEY` is not read. |
| Direct transport (default) | The existing Anthropic adapter (unchanged) |

## Delivered (tests written first)

| Deliverable | Where | Evidence |
| --- | --- | --- |
| Bifrost adapter: OpenAI-compatible `/v1/chat/completions` with a provider-qualified alias, `response_format` JSON schema, `redirect: 'error'`, and no retries (the gateway owns retry). Failures map to the existing codes (429 → `RATE_LIMITED` with `retryAfterMs`, 5xx → `MODEL_UNAVAILABLE`, 401/403 → `PROVIDER_REJECTED`/authentication, `length`, `content_filter`/refusal, model mismatch, invalid JSON). Streaming callers receive the complete validated text once. | `server/llm/bifrost-adapter.ts` (reuses the direct adapter's completion and usage helpers, so receipts are identical) | `tests/llm-bifrost.test.ts` (7), including an end-to-end gateway run |
| Transport configuration: the host allowlist (default loopback) is enforced in config and again in the adapter; https is required in production except on loopback; no credentials, query or fragment in the URL; Bifrost only with `anthropic` mode; `VITE_BIFROST_VIRTUAL_KEY` is refused | `server/llm-config.ts` | Same file |
| Actual route in telemetry: each attempt's observer payload gains `route` (provider, model, profile, transport) | `server/model-gateway.ts` | `tests/llm-bifrost.test.ts`; the `llm-gateway` observer test was updated for the additive field |
| Trace exporter: metadata only through an explicit field allowlist, an https allowlisted endpoint, a 5 s timeout, failures swallowed, created only when tracing is approved, and wired in `createModelGateway` | `server/llm/tracing.ts` | `tests/llm-tracing.test.ts` (6), including gateway wiring |
| Trace-export approval gate (RD-04) | `server/llm-config.ts` | Existing credential-error precedence kept (`llm-config` test unchanged) |
| Documented variables (no values) | `.env.example` | — |

## Gate assessment

| Gate | Status |
| --- | --- |
| Existing LLM API behaviour and preferences preserved | Met: all 247 root tests pass, including every pre-existing gateway, catalogue, preference, HTTP and orchestration test; Chrome regression (build log) |
| Model switching without caller changes | Met: the transport is chosen by configuration in `createModelGateway`; callers and profiles are unchanged |
| Actual route visible in telemetry | Met (`route` on every attempt) |
| No unauthorised provider paths | Met: allowlisted hosts in config and adapter; boundary tests still pass (no vendor SDK or host outside the adapters) |
| Contract, streaming, fault and evaluation tests | Met offline: receipts verified by the gateway, streaming fallback, the failure-code matrix, deadline and abort paths; the evaluation catalogue test passes |
| Rollback without loss of task state | Met: unset `LLM_TRANSPORT` to return to the verified direct adapter. Task, attempt and event records are transport-independent. |
| Live smoke | **Deferred**: needs a staging Bifrost with an owner-approved synthetic call |

## Remaining follow-ups (recorded, not regressions)

- D-2/D-3: the catalogue runtime (`server/llm/adapters.ts`, SDK) and the gateway (`server/llm-adapters.ts`, raw fetch) remain two Anthropic paths. Consolidating them needs a cutover with the live-call evidence above.
- The research API's direct Anthropic adapter remains a recorded ADR 0006 gap (guarded).
