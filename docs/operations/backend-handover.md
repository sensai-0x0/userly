# Userly LLM backend handover

## Integration pack

| Artifact | What it covers |
| --- | --- |
| [Workflow HTTP contract](../CONTRACTS.md#local-http-v1) and [fixture LLM transport](../CONTRACTS.md#fixture-llm-transport) | Scoped bearer roles, revision checks, run commands, streaming, diagnostics, and recovery |
| [External research API OpenAPI](../../api/openapi/external_openapi.yaml) | The separately owned Bun API and its 33 paths |
| [Contract exporter](../../scripts/export-contracts.ts) | Canonical workflow, stage, model provider and event JSON Schema |
| [Versioned event examples](../../llm/frontend/phased-llm/backend/userly-llm-phases/fixtures/events-v1.json) | Success, approval-shaped events, cancellation, errors and replay |
| [Fixture context](../../llm/frontend/phased-llm/backend/userly-llm-phases/fixtures/studio-context.json) and [executable client](../../scripts/llm-fixture-journey.ts) | The six-stage local journey using synthetic context |
| [Evaluations](../../plans/.archive/backend/userly-llm-phases/phase-11.md), [threat model](../security/userly-threat-model.md) and [runbook](llm-runbook.md) | Acceptance evidence, operational boundaries and known gaps |

Run `bun run --silent contracts` from the repository root for the complete schema bundle. The workflow process also serves `GET /api/v1/contracts`. From `api/`, `bun run contract:check` compares the two tracked OpenAPI copies to the running API’s route contract.

Clients should keep workflow and API credentials scoped to approved projects. Authors start, cancel, recover, refine and queue instructions. A separate human reviewer approves an exact finished document. Use a fresh key for a changed command and the original key for an identical replay. A 409 response identifies a missing prerequisite, changed revision or key conflict. Refresh run state before deciding whether to submit a new command.

Use `llm-event-1` with `Last-Event-ID` for durable replay. Treat text deltas as provisional. Fetch the committed revision from the terminal event, and use the status endpoint for runs created before event capture. A disabled runtime retains template generation, document reads and committed event replay.

## Staging and production approval

1. The release owner selects the staging and production workflow services, SQLite data volumes, approved source ref, CI promotion route and deployment identity. Record each choice in the change or release request.
2. Inject the private principal digest file through `USERLY_PRINCIPALS` and the workflow database path through `USERLY_DB`. Use the host secret manager for provider credentials on the workflow service. Configure the research API with its read-only workflow operator bearer, trusted service URL and separate PII encryption key. The existing worker boot check expects its operator bearer to cover all projects. Confirm the build and logs contain no injected values.
3. Deploy the same reviewed commit to staging. Verify readiness, least-privilege credentials, restart and rollback against a disposable fixture. Run the agreed staging load measurement. A provider smoke needs an explicit scope, model, credential owner and spend cap.
4. Obtain the owner’s sign-off on P0 evidence and residual gaps. Promote the approved commit with the authorised CI workflow. Confirm production readiness and the approved smoke result. Retain the tested rollback version and a protected database backup.

The owner approved the local handover on 2026-12-07 and designated `develop` for promotion. The handover covers the verified local fixture runtime and the separately approved synthetic provider evaluation. Hosted identity and secret injection, live transfer clearance for Studio, and the research worker’s originating-job grant remain open. Phase 13 frontend integration has its own approval gate.
