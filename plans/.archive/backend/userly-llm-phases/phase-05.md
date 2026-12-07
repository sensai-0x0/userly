# Phase 05 — Model gateway

**Parent:** BE-05 | **Dependencies:** 03, 04 | **Status:** VERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** server/model-provider.ts; shared gateway only if justified. Paths are candidates pending inspection.

## Child tasks

- [x] **BE-05.01 — Extend authoritative provider interface.** Acceptance: No parallel invocation pathways.
- [x] **BE-05.02 — Implement deterministic mock adapter.** Acceptance: Scripted streaming, failures and usage fixtures.
- [x] **BE-05.03 — Integrate Anthropic adapter.** Acceptance: Approved live smoke test and capability checks.
- [x] **BE-05.04 — Normalise streaming, errors and usage.** Acceptance: Provider-neutral contract parity.
- [x] **BE-05.05 — Implement bounded timeouts, retry and cancellation.** Acceptance: Abort propagation and no unsafe retry of side effects.
- [x] **BE-05.06 — Enforce routing and budget hooks.** Acceptance: Reject unsupported capabilities or unapproved provider transfers.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Local verification and release gate

[The model gateway](../../../server/model-provider.ts) is the single application path for upstream inference. It selects an explicit profile by task, validates provider-neutral input and receipts, binds the request contents to the durable task, enforces data policy and reserves the tenant budget before dispatch. The [Anthropic adapter](../../../server/llm-adapters.ts) implements the Claude Messages API with structured output, provisional text streaming and usage normalization. It checks the returned model against the pinned profile. The mock supports deterministic success, malformed output, cancellation, timeout, rate limits and interrupted streams. [Claude Messages API](https://platform.claude.com/docs/en/api/http/messages/create), [Streaming messages](https://platform.claude.com/docs/en/build-with-claude/streaming).

Automatic retries require a definite rate-limit rejection, no billable usage and no provisional output, and stay within the configured attempt limit and deadline. Post-dispatch uncertainty retains the reservation. The API registry can no longer create a direct Claude client from an environment key. It retains the injected compatibility adapter for existing contract tests. BE-07 connects authorised stage actions and research jobs to the shared gateway.

Seven gateway cases, strict TypeScript, 124 root tests, 86 API tests, the 33-path OpenAPI check and schema export passed locally. Chrome passed 22 cases with one opt-in audit case skipped. HTTP provider calls were simulated. No external trace export ran.

Two prior approved attempts to `claude-haiku-5-5` returned a billing-related HTTP 400 without a usage receipt or automatic retry. After the owner confirmed API credit was available, the approved gateway smoke succeeded on Claude Haiku 4.5 (`claude-haiku-4-5-20251001`). It returned the exact expected structured marker, four text deltas, and reported 192 input and 12 output tokens. The gateway calculated US$0.000252 under the US$0.005 test cap. This verifies BE-05.03. Stage and research-job orchestration remain in BE-07.

The [scoped smoke command](../../../scripts/llm-smoke.ts) sends one synthetic streaming request with structured output, no retries and an explicit model, pricing and spend ceiling. It reads a workflow-only credential and reports only the matched model, usage and delta count after validation.

An independent retest timed out after the original 30-second deadline. One follow-up allowed 185 seconds for cold schema compilation, retained zero automatic retries, and stayed within the original US$0.01 reservation ceiling. The live `claude-haiku-5-5` response passed the exact-marker and streaming checks in 1,550 ms, returned two text deltas, and reported 256 input and 16 output tokens. The gateway recorded US$0.000034. [Anthropic structured-output latency](https://platform.claude.com/docs/en/build-with-claude/structured-outputs).
