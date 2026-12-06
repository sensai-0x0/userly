# SensAI UX Researcher API

This is the REST facade defined by [`openapi/external_openapi.yaml`](openapi/external_openapi.yaml). It runs on Bun with Hono. Each external provider in [`services/`](services/README.md) sits behind an adapter that the application owns. Long-running and external actions run as durable jobs.

Ownership follows [ADR 0004](../docs/adr/0004-single-ownership-research-api.md). The workflow server owns projects, phases, findings, reviews and credentials. This API stores only participants, participant consent decisions, evidence segments, jobs, provider resources, idempotency keys, the webhook inbox, untrusted synthesis drafts and an audit of its own operations. It reads and writes workflow records through the workflow server with the caller's token.

## Run it

```sh
# 1. Start the workflow server from the repository root (see docs/CONTRACTS.md for creating
#    principals). Include one operator principal for this service.
USERLY_PRINCIPALS=/path/to/principals.json bun run api
# 2. In another shell:
cd api
bun install
cp .env.example .env    # set WORKFLOW_SERVICE_TOKEN and PII_ENCRYPTION_KEY; providers stay off until configured
bun run dev             # http://127.0.0.1:8000; interactive reference at /docs (non-production)
```

Callers use their workflow bearer tokens. There is no separate token minting.

| Command | Purpose |
| --- | --- |
| `bun run typecheck` | Strict TypeScript check. |
| `bun test` / `bun run test:coverage` | Unit and integration tests. They use in-memory SQLite, fake providers and the real workflow server in-process on a loopback port. They make no external network calls. |
| `bun run contract:check` | Checks Hono against canonical `api/openapi/external_openapi.yaml` and checks the root mirror. Pass `--sync` after editing the canonical file. |
| `docker build -t research-api .` | Production image. Persist `/data`. |

## Design

| Concern | Approach |
| --- | --- |
| HTTP | Hono with `@hono/zod-openapi`. Zod schemas validate requests and generate `/openapi.json`. Body schema failures return 422. Malformed parameters, headers and JSON return 400. |
| Errors | Every failure returns `{ code, message, retryable, trace_id }`. `trace_id` matches the `X-Request-Id` header. Upstream bodies never appear in error messages. |
| Auth | Opaque workflow bearer tokens, resolved through the workflow server's `GET /api/v1/session` and cached by token digest for `SESSION_CACHE_MS`. Roles are `author`, `reviewer` and `operator`, applied with least privilege. Only authors run research actions that create participant records: consent, contact details, invitations, bookings, imports, synthesis and publication. Operators handle job retry and cancel, webhook replay, integrations, metrics, the audit log and participant erasure. Reviewers read here and review through workflow commands. The workflow server enforces project scope on project reads and returns 403 `SCOPE_DENIED`. Records owned by this API, such as jobs, return 404 outside the caller's scope. |
| Persistence | Services depend on the asynchronous repository ports in `src/repositories/ports.ts` and a `transaction` unit of work, never a database handle. The `bun:sqlite` adapter in `src/repositories/sqlite/` serialises access with an async lock and fails fast if the outer store is used inside a transaction. `tests/repositories/conformance.ts` is the suite every adapter must pass. Migrations are forward-only. |
| Async work | Provider actions return **202 Accepted** with a `Job`, a `Location: /v1/jobs/{id}` header and `Retry-After`. Poll `GET /v1/jobs/{id}`. Job states are `INACTIVE` (queued), `ACTIVE`, `FINISHED` (with `result_id`) and `ERROR`. Only `ERROR` jobs can be retried, and only `INACTIVE` jobs can be cancelled. |
| Idempotency | `Idempotency-Key` is required on every mutation that creates a job. Repeating the same key and body replays the stored response (`Idempotent-Replayed: true`). Reusing a key with a different body returns 422. The key is reserved, the action runs and the response is stored in one transaction, so a crash leaves nothing behind and concurrent duplicates replay the first response. Keys are scoped per principal and route, and expire after 24 h. |
| Pagination | Lists use opaque keyset cursors (`?cursor=&limit=`, max 100). The `X-Next-Cursor` header carries the next cursor and is absent on the last page. |
| Worker | An in-process SQLite queue with leases, exponential backoff with jitter, and `Retry-After` handling. Upstream 408, 409, 425, 429, 5xx and network errors are retried. Other 4xx errors fail permanently. |
| Rate limits | `hono-rate-limiter` limits each authenticated principal, and each client address on public routes. Failed authentications are limited per client address (`AUTH_FAILURE_LIMIT` per window), because each lookup costs a workflow call. Concurrent lookups of one token share a single call. `X-Forwarded-For` is trusted only when `TRUST_PROXY=true`. |
| Webhooks | `POST /v1/webhooks/{provider}` verifies the raw bytes before parsing, deduplicates on the provider's delivery id, stores the event (inbox pattern) and returns 202. |
| Ops | `/health/live` and `/health/ready` are public. Readiness is `unavailable` without the database, and `degraded` when the worker is stopped or the workflow server is unreachable. `/metrics` serves Prometheus metrics and requires the operator role. `/v1/audit-events` lists the audit log of this API's own operations. Workflow commands are journalled only by the workflow server. |
| Workflow server | `src/workflow/gateway.ts` is the port and `http-gateway.ts` the adapter. Responses are validated at the boundary. Workflow errors keep their status, code and HOLD prerequisites (`missing`). An unreachable server returns a retryable 503 `WORKFLOW_UNAVAILABLE`. At startup, `WORKFLOW_SERVICE_TOKEN` must resolve to a full-scope operator, or the process exits with a configuration error. Before running a job, the worker confirms that its project still exists. Erasure jobs are exempt from that check. |

## Research gates

Gates are deterministic. Each gate runs when a job is accepted and again when it executes, so consent withdrawn in the meantime stops the external action.

- **Consent:** each action needs the participant's latest consent decision to grant specific purposes:
  - invitations and CRM records need `contact`
  - bookings and Meet spaces need `interview`
  - Koji imports need `interview` and `transcription`
  - tl;dv imports need `recording` and `transcription`
  - synthesis and evaluation need `ai_analysis`

  A missing purpose returns 403. A consent that has been superseded by a later decision returns 409.
- **Review and phases:** these are workflow gate commands. Send them to `POST /v1/projects/{project_id}/workflow-commands`, for example `review_ux_report`. The workflow server checks roles, independent review and revisions, then journals the command. This API has no review or phase rules of its own.
- **Synthesis:** model output is stored as an untrusted draft (`GET /v1/projects/{project_id}/syntheses/{synthesis_id}`) that cites evidence segments. It becomes findings only when an author rewrites it as a workflow `ux_report`, whose findings cite reviewed readout artifacts.
- **Publication:** `publish_findings` takes one `ux_report` artifact. Every finding in it must be approved at the artifact's current digest with its inputs still usable. Otherwise the request returns 409 `FINDINGS_NOT_APPROVED`, or `REPORT_NOT_USABLE` when an input was superseded or its consent lapsed. The job checks again with `WORKFLOW_SERVICE_TOKEN` before writing to Notion. If the artifact changed since the request, the job fails with `REPORT_CHANGED`.
- **Fixture boundary:** the workflow transport accepts commands only for fixture projects. Commands for research projects are denied upstream until real collection and promotion are approved.
- **Deletion:** immediately withdraws every purpose and redacts the participant's evidence. The job then deletes the Attio record and the Brevo contact and erases the encrypted contact details. An operator with full scope can erase participants of a project the workflow server no longer knows.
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
- ADR 0004 changed the contract itself: `transition_phase` and `review_finding` were replaced by `submit_workflow_command`, and `get_synthesis` was added. `Project`, `Finding` and the publication and evaluation bodies now follow the workflow server's records, and project IDs use the workflow identifier format. These are spec changes, not deviations.

## Known limits

- SQLite and the in-process worker run on a single node. Running several replicas needs a shared database and queue (for example Postgres with `SKIP LOCKED`) and a shared rate-limit store.
- Webhook events are stored and matched to projects. Events are not yet ingested automatically into evidence; use the import endpoints.
- Participant consent decisions are not yet bound to a workflow protocol consent record (`GAPS.md`).
- Schema version 2 migrates a pre-ADR 0004 database. The old projects, findings (with reviews) and evaluations are kept as read-only `legacy_*_v1` tables. Queued and running jobs fail with `MIGRATED_PROJECT_UNKNOWN`, because old project IDs do not exist in the workflow server. Only operator erasure works on those rows.
- Evidence segments are not yet linked to the workflow readouts that summarise them (`GAPS.md`).
- Unverified upstream details:
  - Tally's link between a question block and its input block
  - whether Tally signs the raw body
  - PostHog's webhook signing scheme

  Test these against a live workspace before you enable them.
- Koji has no endpoint for checking credentials, so its health is reported as `unknown`.
