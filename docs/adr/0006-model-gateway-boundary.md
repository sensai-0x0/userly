# ADR 0006 — Userly model gateway boundary

The project owner approved this code and deployment boundary on 2026-12-07. [The backend LLM PRD](../../plans/.archive/backend/userly-llm-phases/README.md) supplies requirements and phase gates.

## Decision

Host one TypeScript model gateway in the existing workflow runtime under `server/`. Studio calls it in-process through the existing generation and assistance boundaries. The Bun research API uses its existing connection to the workflow service for scoped, typed synthesis and evaluation invocations. The gateway owns provider credentials, permitted model profiles, request deadlines, admission and budget reservations, usage reconciliation and provider error and event normalization.

The existing workflow runner and gate retain authority over projects, research artifacts, findings, reviews and promotion. The documentation executor continues to own document revisions and transitions through the four-state reducer in [ADR 0003](0003-execution-state-dimension.md). The API continues to own external research jobs, participant consent, evidence segments and untrusted synthesis drafts, as described in ADR 0004. The gateway proposes output and has no authority to change those records, execute tools or approve research. Methodology and deterministic evidence checks stay in the [research engine](../../packages/research-engine/).

The service endpoint must authenticate a task-scoped workload, bind the invocation to a verified project and originating authorised job, and reject unapproved task or data classes before sending a provider request. It does not accept arbitrary prompts, model IDs, destinations or credentials from clients. Keep raw participant data, sensitive source and secrets out of external prompts and traces. Consent and provider transfer approval are separate requirements. The existing Anthropic adapter should migrate behind this gateway with its structured validation and evidence checks preserved. Anthropic credentials belong only to the workflow deployment after cutover. Mock mode provides deterministic tests, while the disabled application retains its template behavior.

## Consequences

- Both consumers share one provider policy and one reservation ledger. The existing API dependency on the workflow service also covers model work.
- The first implementation needs neither a new gateway package nor a third deployment. The provider-neutral contract can support a separate gateway deployment if load, availability or isolation requirements justify one later.
- A shared in-process package in both runtimes would still require a single authority for credentials and atomic cross-runtime budget accounting. The selected boundary keeps both in one process.
- LangSmith export stays off until approved. Trace instrumentation uses allowlisted metadata and omits prompts, output bodies and sensitive evidence.
- Live transfers, budget amounts, deployment changes and the production release remain separate review gates. Phase 13 stays deferred under the PRD.

The design uses centralized provider access, credentials and policy enforcement described in [Kong’s architecture documentation](https://developer.konghq.com/ai-gateway/architecture/), [Cloudflare’s AI Gateway changelog](https://developers.cloudflare.com/ai-gateway/changelog/) and [Vercel’s December 2026 gateway guide](https://vercel.com/i/what-is-an-ai-gateway).
