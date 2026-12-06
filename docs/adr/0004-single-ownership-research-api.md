# ADR 0004: Single ownership between the workflow server and the research API

Adopted on 2026-12-07 by the project owner. It supersedes the parts of `api/openapi/external_openapi.yaml` that modelled projects, phases, findings and credentials inside `api/`.

## Context

`api/` was built in its own worktree as a standalone facade over external research providers. It kept its own SQLite database, which had its own `projects` table, phase list (`IDEATION … LIVE`), findings with a reviewer-approval gate, HS256 JWT credentials and audit log. The workflow server (`server/`, `src/workflow/`) already owns projects, the ten gated research phases, artifacts that include findings, independent review at an artifact digest, the journal and the scoped bearer principals. So two services could disagree about which projects exist, which phase a project is in, and whether a finding is approved.

## Decision

Each kind of data has exactly one owner. No record is copied into a second store, and a service never reads another service's database file.

| Data | Owner | How the other side uses it |
| --- | --- | --- |
| Projects, phases, artifacts, findings and reviews | Workflow server | `api/` reads and writes through the workflow HTTP API and its gate. It stores only workflow project and artifact IDs. |
| Principals (identity, role, project scope) | Workflow server | `api/` resolves each bearer token with `GET /api/v1/session`. Roles are `author`, `reviewer` and `operator`. `operator` is a service role, never a gate actor. |
| Research journal and denial audit | Workflow server | Commands sent through `api/` are journalled once, by the workflow server. |
| Participants (encrypted contact details) and participant consent decisions | `api/` | Referenced by pseudonymous participant IDs. |
| Evidence segments imported from providers | `api/` | Workflow readout artifacts summarise collected evidence. `ux_report` findings cite those reviewed readouts in `evidenceRefs`, never segment IDs. Linking segments to the readout that summarises them is a recorded gap. |
| Jobs, provider resources, idempotency keys, webhook inbox and integration health | `api/` | — |
| Untrusted AI synthesis drafts and evaluations | `api/` | A draft cites evidence segments. An author rewrites it as a workflow `draft_ux_report` whose findings cite reviewed readouts. Only that artifact is authoritative. |
| Audit of `api/`-owned operations (participants, jobs, webhooks, integrations) | `api/` | Workflow actions are not logged again. |

### Contract changes

- `create_project` and `get_project` are pass-throughs to the workflow server. Project IDs use the workflow `identifier` format.
- `transition_phase` and `review_finding` are removed. They are replaced by `submit_workflow_command`, which forwards one workflow command (`eventInput`) to the runner and gate, and returns the workflow result.
- `list_findings` returns findings from active `ux_report` artifacts. A finding is `approved` only when its artifact was reviewed at its current digest and every upstream input is still usable (not superseded, consent current), as the gate itself requires. It is `blocked` when reviewed but no longer usable, and `draft` otherwise. `evidence_ids` are readout artifact IDs.
- Errors carry the workflow gate's `missing` prerequisites when a command is held.
- `publish_findings` takes one approved `ux_report` artifact. The job checks again, when it runs, that the artifact is still active and approved at the same digest.
- `synthesize_evidence` produces a draft that can be read at `GET /v1/projects/{project_id}/syntheses/{synthesis_id}`. `evaluate_synthesis` evaluates a draft.
- Bearer tokens are the workflow server's opaque tokens. `JWT_SECRET` and token minting are removed from `api/`.

### Workflow server additions

- `GET /api/v1/session` returns the caller's principal (`id`, `role`, `projects`).
- `GET /api/v1/projects/:id/findings` returns the findings of active `ux_report` artifacts, with their artifact ID, digest and approval status. These are reviewed interpretations, not raw participant data.
- Principals may have the `operator` role. Operators can read scoped projects. They cannot create projects, run or assess commands, request assistance, read the reviewer audit, or issue documentation commands.

### Roles in `api/`

Least privilege applies. Only authors run research actions that create participant records: consent, contact details, invitations, bookings, imports, synthesis and publication. Operators handle job retry and cancel, webhook replay, integrations, metrics, the audit log and participant erasure. Reviewers review only through workflow commands.

### Persistence

Both services stay on SQLite for this milestone. All data access goes through asynchronous repository interfaces, so that a later move to another database replaces only the storage adapters:

- The workflow server already has them (`WorkflowStore`, `StageStore`), with memory and `node:sqlite` implementations and conformance tests.
- `api/` defines its ports in `api/src/repositories/ports.ts`. The `bun:sqlite` adapters live in `api/src/repositories/sqlite/`. Services receive repositories and a `transaction` unit of work, never a database handle. A shared conformance suite runs against each adapter.

## Consequences

- `api/` cannot write to research-mode projects while the workflow transport accepts commands only for fixtures. This is the gate working as intended. Real collection, promotion and publication still need independent human approval.
- `api/` depends on the workflow server at runtime. If the workflow server is unavailable, `api/` returns `503 WORKFLOW_UNAVAILABLE`, and `/health/ready` reports the dependency.
- Participant consent decisions are not yet bound to a workflow protocol consent record, and evidence segments are not yet linked to the readouts that summarise them. Both are recorded as gaps. They are missing links, not duplicates.
- The job worker confirms, with the service credential, that a job's project still exists before running it. Erasure jobs are exempt, so participant data can always be erased. `WORKFLOW_SERVICE_TOKEN` must belong to a full-scope operator, and startup fails otherwise.
- Migration version 2 keeps the old `projects`, `findings` (with reviews) and `evaluations` tables as read-only `legacy_*_v1` history. It fails queued and running jobs, because their project IDs do not exist in the workflow server. An operator with full scope can still erase participants of such orphaned projects.
- Authentication costs a workflow call, so failed authentications are limited per client address (`AUTH_FAILURE_LIMIT`), and concurrent lookups of one token share a single call.
- The earlier proposal to move `api/` audit events into the workflow audit table was not adopted. Once projects and findings moved, the remaining `api/` events describe data that only `api/` owns, so no event is recorded twice.
