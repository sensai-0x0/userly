# Phase 04 — Configuration and secrets

**Parent:** BE-04 | **Dependencies:** 02 | **Status:** VERIFIED | **Priority:** P0 unless explicitly optional

**Ownership / locations:** Existing authoritative config directory and dependency container. Paths are candidates pending inspection.

## Child tasks

- [x] **BE-04.01 — Validate environment-specific configuration and precedence.** Acceptance: Redacted startup errors; deterministic resolution.
- [x] **BE-04.02 — Define model profiles, capabilities and limits.** Acceptance: Explicit model IDs, timeouts, retries and data policy.
- [x] **BE-04.03 — Configure server-only secrets and deployment injection.** Acceptance: No credentials in VITE variables, bundles or logs.
- [x] **BE-04.04 — Configure mock and live modes.** Acceptance: CI needs no credentials; production never silently uses mock.
- [x] **BE-04.05 — Expose readiness and safe configuration diagnostics.** Acceptance: Disabled providers do not require credentials; enabled invalid providers fail readiness.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Configuration and verification

The workflow process resolves safe defaults, then the shared configuration file, the selected environment layer and validated environment overrides. Relative `LLM_CONFIG_PATH` values resolve from `config/llm/` within the repository independent of the working directory. A file can declare `shared` settings and an `environments` map keyed by `development`, `test`, `staging` or `production`. Each layer can set `mode`, `tenantId`, `timeoutMs`, `maxRetries`, `maxConcurrentRequests`, `dailyUsdMicros` and `profiles`. An explicit environment variable takes precedence over each matching file option.

Development and production default to disabled. Test defaults to mock, which needs no provider credentials. Production rejects mock. `LLM_ENABLED=false` is an explicit disable switch. The legacy `USERLY_MODEL_PROVIDER` remains lower priority than `LLM_MODE`; `none` maps to disabled. Anthropic requires a positive budget, a server-injected credential and explicit `fast`, `balanced` and `reasoning` profiles. A live profile includes `revision`, `model`, `capabilities`, `maxInputTokens`, `maxOutputTokens` and `pricing` with `inputUsdMicrosPerMillion` and `outputUsdMicrosPerMillion`. Environment model ID overrides do not supply pricing. Configure model and pricing together and advance the profile revision when either changes.

The committed [environment template](../../../.env.example) names settings without credentials. Startup rejects client-prefixed provider or tracing credentials and reports invalid setting names only. `GET /api/v1/health/ready` exposes disabled, available or unavailable status. An enabled configuration stays unavailable until BE-05 installs its adapter. Existing workflow liveness retains its response format.

Verification: all four focused configuration tests, strict workflow TypeScript, 117 root tests, the app build and a client bundle scan passed. The scan used two synthetic server-only canaries, neither of which appeared in the bundle. No credential was supplied to a provider.
