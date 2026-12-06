# SensAI UX Researcher API

This is the REST facade defined by [`openapi/external_openapi.yaml`](openapi/external_openapi.yaml). It runs on Bun with Hono. Each external provider in [`services/`](services/README.md) sits behind an adapter that the application owns. Long-running and external actions run as durable jobs.

## Run it

```sh
cd api
bun install
cp .env.example .env    # set JWT_SECRET and PII_ENCRYPTION_KEY; providers stay off until configured
bun run dev             # http://127.0.0.1:8000; interactive reference at /docs (non-production)
bun scripts/mint-token.ts alice author      # development bearer token
```

| Command | Purpose |
| --- | --- |
| `bun run typecheck` | Strict TypeScript check. |
| `bun test` / `bun run test:coverage` | Unit and integration tests. Uses in-memory SQLite and fake providers, makes no network calls. |
| `bun run contract:check` | Compares the runtime OpenAPI document with `external_openapi.yaml` and fails on drift. |
| `docker build -t research-api .` | Production image. Persist `/data`. |

## Design

| Concern | Approach |
| --- | --- |
| HTTP | Hono with `@hono/zod-openapi`. Zod schemas validate requests and generate `/openapi.json`. Body schema failures return 422. Malformed parameters, headers and JSON return 400. |
| Errors | Every failure returns `{ code, message, retryable, trace_id }`. `trace_id` matches the `X-Request-Id` header. Upstream bodies never appear in error messages. |
| Auth | HS256 bearer JWT with `sub`, `role` (`author`, `reviewer` or `operator`), `projects` (`*` or IDs), `iss`, `aud` and `exp`. Projects outside the token's scope return 404. |
| Async work | Provider actions return **202 Accepted** with a `Job`, a `Location: /v1/jobs/{id}` header and `Retry-After`. Poll `GET /v1/jobs/{id}`. Job states are `INACTIVE` (queued), `ACTIVE`, `FINISHED` (with `result_id`) and `ERROR`. Only `ERROR` jobs can be retried, and only `INACTIVE` jobs can be cancelled. |
| Idempotency | `Idempotency-Key` is required on every mutation that creates a job. Repeating the same key and body replays the stored response (`Idempotent-Replayed: true`). Reusing a key with a different body returns 422. A request that is still running returns 409. Keys are scoped per principal and route, and expire after 24 h. |
| Pagination | Lists use opaque keyset cursors (`?cursor=&limit=`, max 100). The `X-Next-Cursor` header carries the next cursor and is absent on the last page. |
| Worker | An in-process SQLite queue with leases, exponential backoff with jitter, and `Retry-After` handling. Upstream 408, 409, 425, 429, 5xx and network errors are retried. Other 4xx errors fail permanently. |
| Rate limits | `hono-rate-limiter` limits each authenticated principal, and each client address on public routes. `X-Forwarded-For` is trusted only when `TRUST_PROXY=true`. |
| Webhooks | `POST /v1/webhooks/{provider}` verifies the raw bytes before parsing, deduplicates on the provider's delivery id, stores the event (inbox pattern) and returns 202. |
| Ops | `/health/live` and `/health/ready` (database and worker) are public. `/metrics` serves Prometheus metrics and requires the operator role. `/v1/audit-events` lists the audit log. |

## Research gates

Gates are deterministic. Each gate runs when a job is accepted and again when it executes, so consent withdrawn in the meantime stops the external action.

- **Consent:** each action needs the participant's latest consent decision to grant specific purposes:
  - invitations and CRM records need `contact`
  - bookings and Meet spaces need `interview`
  - Koji imports need `interview` and `transcription`
  - tl;dv imports need `recording` and `transcription`
  - synthesis and evaluation need `ai_analysis`

  A missing purpose returns 403. A consent that has been superseded by a later decision returns 409.
- **Publication:** each finding must be approved by a reviewer other than its author. Otherwise the request returns 409 `FINDINGS_NOT_APPROVED`.
- **Phases:** a project moves forward one phase at a time and can move back any number of phases. Moving beyond DISCOVERY requires at least one approved finding.
- **Deletion:** immediately withdraws every purpose and redacts the participant's evidence. The job then deletes the Attio record and the Brevo contact and erases the encrypted contact details.
- **Allow-lists:** `template_id`, `workflow_key`, `event_type_key` and `destination_key` are keys that environment maps translate into upstream IDs. Clients cannot target arbitrary upstream resources.
- **Real collection stays human:** Tally forms and PostHog surveys are created as drafts.

Participant email addresses and names are encrypted at rest with AES-256-GCM and indexed by keyed hash. They never appear in job payloads or logs.

## Providers

| Provider | Client | Upstream operations | Webhook authentication |
| --- | --- | --- | --- |
| Tally | fetch (no official SDK) | `POST /forms` | `Tally-Signature`: base64 HMAC-SHA256 |
| Attio | fetch (no REST SDK) | `PUT /v2/objects/people/records?matching_attribute=email_addresses` and list entries | `Attio-Signature`: hex HMAC |
| Brevo | `@getbrevo/brevo` | `transactionalEmails.sendTransacEmail` and contact blacklist check | Bearer token (Brevo does not sign) |
| Make | `@makehq/sdk` | `scenarios.run(id, data, { responsive: false })` | Standard Webhooks |
| Cal.com | fetch (`cal-api-version: 2026-02-25`) | `POST /v2/bookings` | `X-Cal-Signature-256`: hex HMAC |
| Koji | fetch | `GET /interviews/{id}`: each answer is stored as one evidence segment with its question | Standard Webhooks |
| tl;dv | fetch, behind `FEATURE_TLDV_ALPHA` | `GET /v1alpha1/meetings/{id}` and its `/transcript`. Speakers are pseudonymised. | Shared `?token=` (tl;dv does not sign) |
| Google Meet | `googleapis` (`meet_v2`) | `spaces.create`, using a service account with domain-wide delegation | none |
| Notion | `@notionhq/client` (`Notion-Version: 2026-12-01`) | `pages.create` under a `data_source_id`, with block batches of 100 | `X-Notion-Signature`: `sha256=` hex HMAC |
| Claude | `@anthropic-ai/sdk` | `beta.messages.parse` with Zod structured output, `claude-opus-5-5` and `fallbacks: "default"` | none |
| PostHog | fetch (posthog-node only captures events) | `POST /api/projects/{id}/surveys/` | Standard Webhooks |

The Claude adapter passes evidence as escaped, delimited data and tells the model to treat it as participant content, not instructions. Each finding's citations are filtered to the evidence actually supplied, and findings left without a valid citation are dropped.

## Deviations from the specification

- `receive_provider_webhook`: the spec requires `Idempotency-Key`, but upstream providers do not send it. The header is used when present. Otherwise the provider's delivery id is used, or a hash of the body. This exception is listed in `scripts/check-contract.ts`.
- The `idempotency-key` header parameter is declared in lowercase because Hono validates lowercased header names. HTTP header names are case-insensitive.
- The `evaluate_synthesis` results are stored in `evaluations`, and the job's `result_id` points to them. The spec has no endpoint for reading them.
- `list_audit_events` also accepts `cursor` and `limit`. This is an addition and does not break the contract.

## Known limits

- SQLite and the in-process worker run on a single node. Running several replicas needs a shared database and queue (for example Postgres with `SKIP LOCKED`) and a shared rate-limit store.
- Webhook events are stored and matched to projects. Events are not yet ingested automatically into evidence; use the import endpoints.
- Unverified upstream details:
  - Tally's link between a question block and its input block
  - whether Tally signs the raw body
  - PostHog's webhook signing scheme

  Test these against a live workspace before you enable them.
- Koji has no endpoint for checking credentials, so its health is reported as `unknown`.
