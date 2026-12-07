# Userly backend contracts

TypeScript and Zod define the runnable contracts. Run `bun run --silent contracts` to print the current JSON Schema catalog and versioned phase map. The export describes structure. Runtime refinements, project scoping, role checks, provenance and consent checks run in the owning code. The local HTTP transport exports additional wire contracts without changing the workflow policy version.

| Boundary | Authority | Explicit contract |
| --- | --- | --- |
| Research intake | [Engine context schemas](../packages/research-engine/src/schemas/context.ts), [intake artifact](../src/workflow/artifacts.ts), [Studio projection](../src/workflow/questions.ts) | `ResearchContextDraft` supports incomplete browser intake. A versioned `research_intent` artifact persists the validated `ResearchContext` plus the workflow's explicit problem and journey. |
| Methods and sampling | [Method selection](../packages/research-engine/src/methods/select.ts), [sampling](../packages/research-engine/src/sampling/plan.ts) | Deterministic plans, unresolved inputs, sourcing, and limitations from an intake context. Planning produces no participant evidence. |
| Research evidence and content review | [Engine schemas](../packages/research-engine/src/schemas/), [brief validator](../packages/research-engine/src/validate/brief.ts), [workflow evidence](../server/evidence.ts) | Evidence items carry stable IDs, kind and source pointers. The runner registers scoped synthetic evidence and resolves its IDs for workflow artifacts. Brief claims cite resolvable evidence. Independent review judges whether citations support the claims. |
| Inherited engine file formats | [Checkpoint](../packages/research-engine/src/schemas/checkpoint.ts), [feedback](../packages/research-engine/src/schemas/feedback.ts), [review](../packages/research-engine/src/schemas/review.ts) | The contract export labels these file schemas `inheritedReference`. The inherited file runtime is exercised by the engine-only regression suite. [ADR 0005](adr/0005-research-engine-runtime-ownership.md) records ownership. |
| Project and phase state | [Workflow state machine](../src/workflow/machine.ts), [runtime schemas](../src/workflow/contracts.ts) | Each project has a unique ID, mode (`fixture` or `research`), monotonic revision, phase records, artifacts and consent records. The state machine defines allowed actions, prerequisites and roles. |
| Workflow artifact, approval and consent | [Artifact schemas](../src/workflow/artifacts.ts), [gate and transition rules](../server/gate.ts), [domain checks](../server/verify.ts) | Write commands select the payload schema by transition. Artifacts carry project-local IDs, author, revision, digest, lineage, supersession and review metadata. An independent human reviewer targets the active artifact ID and digest. Approval rechecks validation. Consent is bound to a protocol, expiration and phase. The policy's full approval scope and expiry are unfinished. |
| Runtime commands and durable history | [Runner](../server/runner.ts), [store port](../server/store.ts), [SQLite implementation](../server/sqlite-store.ts) | `assess` returns `PASS`, `HOLD` or `BLOCK` for a command. `execute` applies the gate before committing. Each successful write compares the expected revision and appends a journal entry atomically. A per-project key is reserved for retries. Audit records capture denial metadata. The tables are versioned as the `workflow` component in `schema_version` ([migrations](../server/sqlite-migrations.ts)). A database written by a newer version is refused. |
| Identity and scope | [Principal schema and scope checks](../server/auth.ts) | The workflow server is the only principal registry. Local scaffolding maps bearer token hashes to `author`, `reviewer` or `operator` principals and explicit project scopes. `operator` is a service role: it reads scoped projects and is never a gate actor. Other services resolve a token with `GET /session` (ADR 0004). Use `kind: "agent"` for automated credentials and `kind: "human"` for human credentials. Existing reviewers without a kind retain their locally assigned role. The gate refuses explicit agents and reserved agent IDs with `HUMAN_APPROVER_REQUIRED`. |
| Project catalog | [Project catalog v1](../src/workflow/project-catalog.ts) | Shared schemas for New Project, the caller's profile, project membership, experiments and file registry metadata. Exported under `projectCatalog` in the HTTP contract and the CLI's `http` section. |
| External research API | [`api/`](../api/README.md), [repository ports](../api/src/repositories/ports.ts), [workflow gateway](../api/src/workflow/gateway.ts), [ADR 0004](adr/0004-single-ownership-research-api.md) | `api/` owns participants, participant consent decisions, evidence segments, jobs, provider resources, idempotency keys, the webhook inbox, untrusted synthesis drafts and its own operations audit. It stores no projects, phases, findings, reviews or credentials. It reads and writes those through the workflow server with the caller's token. Its storage goes through asynchronous repository ports with a conformance suite. |
| Workbench drafts and optional assistance | [Browser store](../src/research/workspace.ts), [assistance port](../server/assistance.ts) | Browser drafts use their own v1 local format. Assistance uses phase-state metadata, marks suggestions as untrusted and has no mutation capability. |
| Documentation lifecycle and execution state | [Lifecycle](../src/workflow/lifecycle.ts), [execution](../src/workflow/execution.ts), [reducer](../src/workflow/execution-reducer.ts), [ADR 0003](adr/0003-execution-state-dimension.md) | There are six stages, each grouping research phases. Each stage has four primary states (`INACTIVE`, `ACTIVE`, `FINISHED`, `ERROR`), and a legal-reason table refines them. Eight primary transitions are allowed and every other pair is rejected. The research contract `workflow-3` is unchanged. |
| Behaviour profiles and documents | [Profile schema](../src/workflow/behaviour.ts), [stage registry](../src/workflow/stages/index.ts), [documents](../src/workflow/documents.ts), [render and validate](../src/workflow/document-render.ts) | Each stage has one profile and one document template. Document revisions are append-only, sections record their `origin` and `inputRevisions`, and only deterministic validation can finish a stage. |
| Context, readiness and invalidation | [Context](../src/workflow/context.ts), [questions](../src/workflow/questions.ts), [readiness](../src/workflow/readiness.ts), [staleness](../src/workflow/staleness.ts) | Context items are versioned and carry provenance and classification. Readiness separates documentation from research, evidence, approval and publication. Changing an input moves only the dependent `FINISHED` stages to `INACTIVE/STALE`. |
| LLM invocation domain | [Invocation schemas](../server/llm-domain.ts), [ADR 0006](adr/0006-model-gateway-boundary.md) | Tasks and attempts are tenant/project-scoped and reference existing stage runs, assistance requests or API jobs. Versioned snapshots record input provenance. Usage reservations and failures are separate from document execution and approval state. |
| Product Impact trace (`impact-1`) | [Contract](../src/workflow/impact.ts), [derivation](../src/workflow/impact-derive.ts), [fixtures](../src/workflow/fixtures/impact/), [baseline](../plans/design-2.0/backend/BASELINE.md) | A read model over the project. There are eight steps, each artifact kind belongs to exactly one, and every step carries six derived dimensions: execution, readiness, evidence support, review, freshness and integration. Nothing is stored. `ERROR` and `REJECTED` are reserved and never derived. Review is `null` for kinds with no workflow review. Fixtures come from real gate commands (`bun run fixtures:impact`), and a test fails if they drift. |
| Documentation runs and storage | [Service](../server/stage-service.ts), [executor](../server/stage-executor.ts), [store port](../server/stage-store.ts), [SQLite](../server/stage-sqlite-store.ts), [exceptions](../src/workflow/exceptions.ts) | One dispatcher handles idempotent, revision-checked commands, bounded retries, a single repair attempt, cancellation through `AbortSignal` and recovery of interrupted runs. Tables are versioned by `schema_version` (`documents` component) with forward-only migrations. |
| Model catalogue and generation adapters | [Catalogue schema](../src/llm/catalog.ts), [model reference](../src/llm/ref.ts), [runtime](../server/model-provider.ts), [adapters](../server/llm/adapters.ts) | `config/llm/providers.yaml` and `config/llm/models.yaml` are the only selectable model list; the browser receives a JSON projection without adapter or credential names. A run records its exact provider/model pair. A missing adapter or credential fails `MODEL_UNAVAILABLE`; an explicit choice is never substituted. Vendor calls use a bounded timeout with SDK retries disabled, and the executor owns the single repair/retry loop. **Data rule:** free-text Studio input has no external-transfer approval, so only `fixture` projects can resolve a catalogue or legacy provider. Research projects run deterministic templates, and an explicit model there is held with `EXTERNAL_TRANSFER_NOT_APPROVED` (enforced in `StageService` and again in `StageExecutor`). With `LLM_MODE=mock`, fixture projects run on the local fixture model, and an explicit selection is held with `MODEL_SELECTION_UNSUPPORTED`. |

## Intake and evidence commands

- Send `draft_research_intent` for `ideation` with `data: { problem, journey, context }`. The engine validates critical fields, mixed-methods components and supplied sampling inputs. The project must match `context.project`. Use `revise_artifact` to append a new revision. Older flattened intents load as before, and fixture commands can use the old shape until the project's first canonical intent. Studio projects active intent facts with the artifact ID as their source, refreshes them on the next documentation run and preserves manually entered Studio facts.
- Send `register_evidence` as a scoped author with one Sensai `EvidenceItem` in `data`. In fixture projects, a source has the form `<kind>:fixture:<slug>`. Register `survey` for Survey, `observation` or `interview` for Usability, and `doc` for Development or Deployment verification. Register corrections under new IDs. Reusing an ID cannot overwrite its source.
- Readouts accept `E<n>` in `sourceRef`, and build and deployment verification accept it in `evidenceRef`. The gate resolves each ID within the current project and phase. Synthesis `findings[].evidenceRefs` can cite a reviewed readout's `E<n>` or a reviewed research artifact ID. The gate records the reviewed artifact ID in lineage and rechecks consent. Older opaque source and verification references are supported in fixtures.

## LLM contract exports

`bun run --silent contracts` exports the provider-neutral request and result schemas, the versioned Studio event envelope and the planned route additions. The [phase evidence](../plans/.archive/backend/userly-llm-phases/phase-02.md) documents auth, replay and compatibility, with synthetic examples. [api/openapi/external_openapi.yaml](../api/openapi/external_openapi.yaml) owns the external research API specification. The root copy is a checked mirror.

## LLM invocation persistence

The [SQLite invocation store](../server/llm-sqlite-store.ts) owns model task and attempt metadata, provenance pointers, scoped events, instructions and budget reservations in the workflow database. Its additive migration is independent of the documentation schema version. The documentation and workflow stores own canonical artifact revisions and approvals. When a fixture run finishes, SQLite commits its validated document, terminal outcome, state transition and successful task pointer together. Queued instructions bind to an open run and an authenticated author. Reservation links prompt corrections to the next model task. The instruction store removes bodies when the run ends or the 24-hour fixture retention period expires. It keeps instruction IDs, fingerprints, status and applied task IDs for history and exact replay.

## Studio task preparation

[Stage instructions](../src/workflow/instructions.ts) attach prompt and output schema versions and the revisions of inputs actually included in the prompt. [Task routing](../server/llm-task-registry.ts) maps supported operations to configured profile IDs. The stage prompt budget applies to the UTF-8 bytes in the system and user messages. The gateway also checks its configured input, output and cost limits. The section service validates the exact requested section IDs before persistence. The gateway accepts evidence references only when kind, ID and digest match its scoped input snapshot. Research gates and consent-aware evidence resolution remain with their existing owners.

## Studio intelligence transport

The frontend consumes the backend-owned [BE-02 schemas](../src/workflow/llm-http-contracts.ts) and [synthetic frames](../llm/frontend/phased-llm/backend/userly-llm-phases/fixtures/events-v1.json) from commit `b46b65f`. Both files are unchanged from that commit. `bun run --silent contracts` exports the transport under `llm.transport`. The [external research OpenAPI](../api/openapi/external_openapi.yaml) owns the separate Bun/Hono research API. The Node Studio currently publishes JSON Schemas and a route inventory. Production OpenAPI for the Studio LLM routes and their operational semantics belong to BE-08/BE-12.

| Boundary | Canonical authority and frontend behavior |
| --- | --- |
| Start, status, cancel, retry and clarification | The existing [stage API](../src/workflow/stage-http-contracts.ts) owns these operations. Commands use expected revisions and idempotency keys. An ambiguous response can be retried with the original key and input while the same stage is open. A revision conflict triggers a fresh read. |
| Event stream | `GET /projects/:id/runs/:runId/events` uses scoped bearer fetch and validates `llm-event-1` envelopes. Durable frame IDs match the sequence. Provisional frames carry no ID and can leave replay gaps. The UI tracks the last durable cursor, discards incomplete text on interruption, and reads authoritative status and document revisions after reconnect or a terminal event. |
| Input and conversation | `POST /projects/:id/runs/:runId/instructions` accepts an idempotency key and text. A receipt reports the server's known delivery status. BE-02 provides no transcript read, attachment upload/reference contract, instruction-edit route, or delivery event. Clarification answers continue through the existing structured input contract. Drafts are kept in the credential connection's memory. |
| Artifacts, evidence and approval | Canonical documents and lineage are read from the workflow API. Versions change only via stage commands. Source revision links use owning stage IDs and exact revisions. Unknown evidence is labelled unavailable. Server-enforced independent approval remains separate from structure validation and generation. |
| Identity and isolation | The browser reads actor role and project mode from the authenticated project summary. A new credential connection resets all role, project, stage and run UI state. The backend owns authorization. BE-02 does not publish tenant enumeration or concurrent-tenant browser authentication. |
| Capability and usage | The proposed scoped capability and usage routes report mode, streaming, queue availability and usage totals. The frontend keeps secrets out of client configuration. Profile editing, limits and provider diagnostics have no frontend contract. |
| Availability | The existing local stage API supports documentation and snapshots. The four new LLM routes are exercised by the [loopback Playwright service](../tests/browser/support/llm-fixture-api.ts) for named synthetic studies. Fixture presentation requires the Playwright build or explicit Vite development opt-in. Live presentation requires the explicit `VITE_USERLY_LLM_LIVE=true` build setting and a scoped live capability response. FE-11 handover and authorization are pending. |

## Integration gaps that affect correctness

- Real-source evidence requires an authorised source and a durable binding to the repository pin or approved collection. The local registry covers synthetic fixtures. Repository snapshot `scopeRef` still requires a server-side lookup and authorisation. Independent workflow reviews use the runner's review record, and upstream engine file reviews are reference formats.
- The workspace browser issues independent draft and read-only snapshot checks. Workflow execute, finalise and authorisation belong at the runner boundary. The other inherited server gate was omitted because it duplicated that policy and had no callers.
- SQLite validates `workflow-3` project rows and adapts stored `workflow-2` rows. The HTTP transport paginates journal reads by revision and audit reads by offset.
- Real evidence eligibility, retention, approval scope and policy binding remain in the [high-priority triage](../plans/GAPS.md).

The [inherited manifest](../.archive/active-plan/spec/manifest.json) and [gate policy](../.archive/active-plan/spec/hook-gates.md) remain requirements references. Their implementation status is tracked by [Userly state](../plans/STATE.md).

## New Project catalog

New Project requires a name and a research goal. The interview captures an optional description and frontend and backend frameworks and languages. The creation request carries a retry key. The authenticated principal supplies the owner, and the server assigns the project ID. The existing workflow project ID remains the canonical key for phase progress, studies and artifacts. Existing workflow records keep their current IDs and authorization.

Project membership joins an explicitly added account to one project. Account profiles use the authenticated principal ID. An experiment belongs to one project and records its creator. Registry metadata records the registering user, project, and optional experiment alongside immutable file size and digest. A composite project and experiment key keeps artifact associations within the correct project. File bytes live in local application storage and public metadata carries no storage path. The registry does not grant research evidence status.

The research API continues to own participant consent, evidence and contact data. Cross-project participant reuse requires its own pseudonymous association, applicable consent, retention and withdrawal. The catalog contracts do not expose participant data or include it in suggestions.

| Method and path under `/api/v1` | Result |
| --- | --- |
| `GET /profile`, `PUT /profile` | Read or save the authenticated account's profile and development preferences. |
| `GET /project-catalog` | List owned and joined projects inside the credential's scope. Use `after` and `limit` to page. |
| `POST /project-catalog` | Create a research-mode project with a personal author credential scoped to new projects. Replaying the same request key returns the existing record. |
| `GET /project-catalog/:id` | Read project information, memberships and experiments as the owner or a member. Read the workflow phase summary from `GET /projects/:id`. |
| `PUT /project-catalog/:id/members` | The owner adds or removes an existing account within that account's credential scope. |
| `POST /project-catalog/:id/experiments` | A scoped author creates an experiment in the project with a retry key. |

## Local HTTP v1

The runtime schemas live in [http-contracts.ts](../src/workflow/http-contracts.ts). Node serves `/api/v1` on loopback. Vite development and preview proxy that path. All project routes use scoped bearer credentials and return private, uncached responses. Requests with bodies use JSON up to 512 KiB. Errors include `code`, `message` and `missing`.

| Method and path under `/api/v1` | Result |
| --- | --- |
| `GET /health` | Service status and workflow policy version |
| `GET /contracts` | JSON Schema of the HTTP transport and workflow |
| `GET /contracts/lifecycle` | The project lifecycle contract: stages, phases and their gates |
| `GET /health/ready` | Model readiness (`ready` returns 200, otherwise 503) for the LLM layer |
| `POST /projects` | Create an explicitly synthetic fixture with a scoped author credential |
| `GET /projects/:id` | Project identity, mode and revision, role, phase summaries, and artifact and phase counts |
| `GET /projects/:id/phases/:phase` | Dependencies and current actions with stages, roles and reviewed artifact requirements. Eligibility remains with the gate. |
| `GET /projects/:id/artifacts` | Artifact metadata by phase, kind and lifecycle status |
| `GET /projects/:id/artifacts/:artifactId` | Exact artifact revision and digest, direct inputs, direct dependents, and unresolved input IDs |
| `GET /projects/:id/evidence/:evidenceId` | Scoped synthetic evidence lookup by exact Sensai ID, with source, phase and registration provenance |
| `GET /projects/:id/journal` | Committed transition metadata with idempotency keys and command digests omitted |
| `GET /projects/:id/audit` | Redacted denied-attempt metadata for a scoped reviewer |
| `POST /projects/:id/assess` | Evaluate a fixture command against its expected revision without writing |
| `POST /projects/:id/commands` | Execute through the runner for a fixture project. Identical retries from the same authorized actor return the original journal outcome and the current summary. Operators are denied with `ROLE_DENIED`. |
| `POST /projects/:id/assistance` | Deterministic or local-model suggestions for a fixture project. Operators are denied; research projects are blocked (`RESEARCH_ASSISTANCE_UNAVAILABLE`) |
| `GET /projects/:id/revision-targets/:artifactId` | Active artifact content for a fixture author preparing a revision; otherwise `REVISION_TARGET_UNAVAILABLE` |
| `GET /session` | The caller's own principal (`id`, `role`, `projects`), never the token digest. Used by other services to resolve a bearer token. |
| `GET /models` | Public model availability: the deployment default pair (or null) and which catalogue providers have an adapter and credential. The catalogue itself is bundled at build time, not re-sent. |
| `GET /projects/:id/impact` | The Product Impact trace (`impact-1`), derived at the server clock for the caller's role. Read-only for every scoped principal. Operators see all actions disabled. |
| `GET /projects/:id/impact/:step` | One trace step, with each active artifact's lineage (inputs, dependents, unresolved inputs) and its artifact route. |
| `GET /projects/:id/impact/relationships` | Typed artifact relationships (`depends_on`, `informs`, `tests`, `evidences`, `implements`, `delivers`, `measures`, `revises`), with unresolved inputs and any cycles reported rather than followed. |
| `GET /projects/:id/impact/artifacts/:artifactId/affected` | Active artifacts that use this one, directly or transitively, each with its path. Includes the governance a revision needs (`revise_artifact` at the active digest and expected revision, then independent review). Never writes. |
| `GET /projects/:id/impact/artifacts/:artifactId/changes` | Field paths a revision changed relative to the artifact it revised. Values are never returned. Returns `NO_PREVIOUS_REVISION` (409) for originals. |
| `GET /projects/:id/impact/delivery` | Handoff, build and deployment records with commits, environments, changed paths and verification outcomes, plus the pinned snapshot commit. `tracker` is `NOT_CONNECTED`. These are payload values, so the route is for fixture authors and reviewers only: operators get `ROLE_DENIED`, and research projects get `PAYLOAD_UNAVAILABLE`. |
| `GET /projects/:id/impact/outcomes` | Outcome view (`outcome-1`): the target from the reviewed PMF experiment, the recorded measurements, a status of `NO_TARGET`, `NO_MEASUREMENTS`, `MET` or `NOT_MET`, and the claim. The claim is always association. The route is for fixture authors and reviewers only, because the target is payload. |
| `POST /projects/:id/impact/outcomes` (201) | Record one measurement: `{ key, metric, value, period, source: manual \| fixture, limitations }`. Fixture authors only. `attribution: controlled_comparison` is refused with `COMPARISON_UNSUPPORTED`, because no `workflow-3` record captures a control. A period ending after the recording time is refused with `PERIOD_IN_FUTURE`. The same key and body return the original record, and a reused key returns `IDEMPOTENCY_CONFLICT`. Stored in `outcome_measurements` (component `outcomes`), outside the project body. |
| `GET /projects/:id/impact/events` | Committed research commands mapped to trace steps (`after` revision cursor, `limit`), plus up to 10 recent documentation runs. Only recorded activity appears. Clients poll, because push streaming is deferred. |
| `POST /projects/:id/impact/:step/intelligence` | `{ task: explain \| challenge \| next_step, expectedRevision }`. Authors and reviewers only, and fixture projects only. The local server passes no provider, so answers are composed deterministically (`source: deterministic`). Routing these tasks through the model gateway (ADR 0006) is a recorded follow-up. Model output is schema-checked. Every citation, and every record-shaped ID in its text, must resolve in the bounded step context. Every observation must cite a record, and suggested actions must be enabled for the caller. It is returned as `untrusted` and never stored. Failures carry a classified `code` and never echo provider text. |
| `GET /projects/:id/findings` | Findings of active `ux_report` artifacts with artifact ID, digest, revision and author. `status` is `approved` only when the artifact was reviewed at its current digest. |

### Stage documentation routes

The schemas live in [stage-http-contracts.ts](../src/workflow/stage-http-contracts.ts), and `GET /contracts` includes them under `stages`. Commands take `{ key, expectedRevision }`. A replay with the same key, actor and body returns `replayed: true`, and any other reuse of a key returns `IDEMPOTENCY_CONFLICT`. Authors issue commands and reviewers approve. An author cannot approve their own revision.

| Method and path under `/api/v1/projects/:id` | Result |
| --- | --- |
| `GET /workspace`, `GET /stages/:stage` | Stage views with execution, readiness, prerequisites, collaborator role, document header and questions. No model call. |
| `POST /stages/:stage/start` (202) | Start a documentation run. Optional `model: { provider, model } \| null`: omitted uses the deployment default, `null` selects deterministic templates. `MISSING_CONTEXT` (409) is returned until each required stage has a validated document. |
| `POST /stages/:stage/input` | Answer decision-critical questions and resume the waiting run |
| `POST /stages/:stage/cancel`, `retry` (202), `reset`, `reopen`, `complete` | Execution controls from the transition table |
| `POST /stages/:stage/approve` | Independent reviewer approval of the current finished revision. This changes `humanApproval` only. |
| `GET /stages/:stage/document[/:revision]`, `GET /stages/:stage/export` | A document revision with its history, or a Markdown export |
| `PUT /stages/:stage/sections/:section` | Edit one section. Requires `expectedDocumentRevision`, and a stale revision is kept as a `conflict_copy`. |
| `POST /stages/:stage/sections/:section/regenerate` (202) | Regenerate one section. User-authored sections are kept. Accepts the same optional `model` as `start`. |
| `POST /stages/:stage/enhancement` | Preview a rewrite for `{ documentRevision }` as a scoped fixture author. The optional local model receives only fenced sections from that canonical revision. The response is an untrusted preview with the same section IDs and no document or stage mutation. |
| `POST /stages/:stage/conflicts/resolve` | Keep one of two conflicting revisions |
| `GET /context`, `POST /context` | Versioned project facts. An update moves dependent finished stages to stale and regenerates nothing. |
| `GET /runs/:runId`, `GET /activity` | Run steps (no prompts or model text), execution history and recent runs |

### Fixture LLM transport

All routes are under `/api/v1/projects/:id` and use the same bearer scope checks as the workflow HTTP service. The versioned schemas are available from `GET /api/v1/contracts` under `llm`.

| Method and path | Result |
| --- | --- |
| `GET /runs/:runId/events` | Server-sent events for a scoped fixture author or reviewer. Resume after a durable `Last-Event-ID` or omit the header for the beginning of the log. |
| `POST /runs/:runId/instructions` | Scoped fixture authors can submit `{ key, text }`. Returns 202 for a new instruction and 200 for an exact replay. An unused instruction is discarded when the run ends. |
| `GET /llm/capabilities` | Fixture model mode, event stream availability and whether the project accepts instructions. |
| `GET /llm/usage` | Project totals for the current UTC day, including billed and reserved millionths of a US dollar and unknown attempts. |
| `GET /llm/diagnostics` | Scoped operator access to readiness metadata and the health path. |
| `GET /llm/metrics` | Scoped operator access to daily attempt outcomes, usage and latency. |
| `GET /runs/:runId/trace` | Scoped operator access to retry-aware task, attempt and trace IDs with outcome metadata. |

Each durable event has an SSE `id` matching its sequence. The terminal event identifies the committed document revision or a typed outcome. Text deltas are provisional, carry no SSE `id` and are absent from replay. A stream closes after a terminal event or after 25 seconds. Reconnect with the last durable ID and use `GET /runs/:runId` for the persisted status, including runs created before event capture. Clients should deduplicate durable events by run ID and sequence.

Artifact listing supports `phase`, `kind`, `status=all|active|superseded`, `beforeRevision` and `limit`. Results run newest first. Pass `nextBeforeRevision` unchanged for the next page. Journal and audit support `after` and `limit`. Journal `after` is an exclusive revision cursor. Audit `after` is a zero-based offset into the ordered deny log. Pass `nextAfter` unchanged for the next page. Each list defaults to 25 and permits 1–100. A null cursor ends the result. Artifact response revisions identify the project state used for that response.

Existing research projects support scoped reads. Fixture writes remain synthetic. Repository verification, real-source evidence integration and production approval binding remain open. The artifact lineage endpoint shows persisted workflow links. The local draft graph remains a separate goal-to-action model.

### Create a local fixture credential

This example creates one scoped author credential and stores the raw token and its configuration in a private temporary directory. Repeat with a different ID and the reviewer role when you need independent review, and combine the two records in the same principal array. Enter the token from `author.token` in **Workflow API**. Use project ID `study-fixture`.

```sh
userly_config_dir="$(mktemp -d)"
node --input-type=module - "$userly_config_dir" <<'JS'
import { createHash, randomBytes } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
const directory = process.argv[2];
const token = randomBytes(32).toString('base64url');
const tokenSha256 = createHash('sha256').update(token).digest('hex');
writeFileSync(join(directory, 'author.token'), token, { mode: 0o600, flag: 'wx' });
writeFileSync(join(directory, 'principals.json'), JSON.stringify([
  { tokenSha256, id: 'fixture-author', role: 'author', projects: ['study-fixture'] },
]), { mode: 0o600, flag: 'wx' });
JS
printf 'Local bearer credential file %s\n' "$userly_config_dir/author.token"
USERLY_PRINCIPALS="$userly_config_dir/principals.json" bun run api
```
