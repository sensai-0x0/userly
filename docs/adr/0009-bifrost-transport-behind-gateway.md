# ADR 0009 — Bifrost as a transport behind the model gateway (amends ADR 0006)

**Status:** **Accepted** by the project owner on 2026-12-08. It records refactor decision RD-03. Bifrost stays **off by default** until a deployment sets `LLM_TRANSPORT=bifrost`.
**Date:** 2026-12-08
**Related:** [ADR 0006](0006-model-gateway-boundary.md), [RF-04 record](../../plans/refactor/phase-04-gateway.md), `refactorv0.2/BIFROST-INTEGRATION.md`

## Context

ADR 0006 places one TypeScript gateway in `server/` with no additional deployment. The Bifrost plan proposes a separate gateway process. A competing gateway would split ownership of admission, budget and retry.

## Decision

- Bifrost is a **transport adapter** for the existing `anthropic` profiles, behind `server/model-gateway.ts`. It is not a second gateway.
- The Userly gateway keeps profiles, task routing, tenant and data-class admission, budget reservation, deadlines, receipt verification and the only retry loop. Bifrost owns provider transport and provider credentials, so `ANTHROPIC_API_KEY` is not read under `LLM_TRANSPORT=bifrost`.
- The Bifrost base URL must be on an allowlist (loopback by default), enforced in configuration and again in the adapter. Production requires https except on loopback.
- Every attempt reports its actual route (provider, model, profile, transport) to telemetry.

## Consequences

- This amends ADR 0006 to permit one extra process when, and only when, `LLM_TRANSPORT=bifrost` is set.
- **Rollback:** unset `LLM_TRANSPORT`. Task and attempt state is transport-independent.
- **Before live use:** an owner-approved staging smoke with a pinned Bifrost version.

## Evidence

`tests/llm-bifrost.test.ts`, `tests/llm-gateway.test.ts`, boundary tests.
