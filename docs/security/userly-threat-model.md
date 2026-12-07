# Userly LLM backend threat model

## Executive summary

The current backend keeps Studio model execution local and limited to fixture projects. The highest-impact changes would be accepting a live provider for project-supplied content, widening worker credentials, or letting a model commit research state. The code keeps those actions behind distinct authorities and keeps model text out of durable event replay. A future hosted service needs a confirmed network boundary, a reviewed workload grant and an explicit rule for approving each external transfer.

## Scope and assumptions

The runtime scope is the Node loopback workflow service, the Bun research API, the shared workflow contracts and the SQLite stores. Production network exposure and secret injection have yet to be verified. Browser presentation, host-account compromise and external-provider internals are outside this review. Build and test fixtures use synthetic content with fake adapters. The standalone live evaluation is a separate operator action with its own scope and budget.

## System model

### Primary components

`server/start.ts` composes the workflow HTTP service, the stage and invocation stores, and the local model. `api/src/index.ts` composes the separate research API. ADRs [0003](../adr/0003-execution-state-dimension.md), [0004](../adr/0004-single-ownership-research-api.md) and [0006](../adr/0006-model-gateway-boundary.md) assign ownership.

### Data flows and trust boundaries

- Client → Workflow API over loopback HTTP. Bearer digests resolve to scoped roles. Schema and body limits apply before data reaches domain services. The transport sends structured errors and private responses.
- Workflow API → Stage service → SQLite. The execution reducer owns transitions. Revision checks and atomic writes keep documents, run state, approval targets and durable events consistent.
- Stage service → Model gateway. Mock-only composition selects the model profile and fences fixture context. The gateway admits an attempt using a pinned data policy and a tenant budget. The provider interface has no tool-execution capability.
- Research API → Workflow API. The API resolves scoped caller tokens and delegates workflow writes. Its worker owns consent and evidence. Production startup refuses API-side Anthropic credentials. The worker has no enabled LLM workload grant.
- Operator → Standalone gateway smoke. The operator selects a synthetic fixture, an approved model, rates and a ceiling. Provider messages are parsed behind a fixed HTTPS adapter. Only result metadata is emitted.

```mermaid
flowchart LR
  A["Scoped collaborators"] --> B["Workflow HTTP"]
  C["Research API"] --> B
  B --> D["Stage and research gates"]
  D --> E["SQLite"]
  D --> F["Local model gateway"]
  F --> E
  G["Approved operator smoke"] --> H["Provider gateway"]
  H --> I["Anthropic"]
```

## Assets and security objectives

| Asset | Why it matters | Objective |
| --- | --- | --- |
| Bearer credentials and provider keys | Confer project authority or spending capacity | Confidentiality and integrity |
| Context, evidence and instructions | May contain information entered by a collaborator | Confidentiality and isolation |
| Revisions, approvals and consent | Decide whether a finding can become authoritative | Integrity and provenance |
| Reservations, run events and checkpoints | Recover from interruption and bound work | Integrity and availability |

## Attacker model

### Capabilities

A client can call public routes with absent or scoped credentials, vary submitted fixture text, disconnect a stream or submit concurrent requests. A provider can fail, delay, or return malformed content. Model text is untrusted.

### Non-capabilities

An unprivileged client cannot choose a provider URL, create a principal, change tenant configuration, or call a server-side tool. Local database file access and configuration writes require host permissions.

## Entry points and attack surfaces

| Surface | Access | Control | Evidence |
| --- | --- | --- | --- |
| Run, project, context and stream HTTP | Scoped bearer | Project lookup and role checks, bounded streams, cursor validation | [HTTP router](../../server/http.ts), [LLM routes](../../server/llm-http.ts) |
| Approval and publication | Scoped reviewer and separate research gate | Human-only check, independent reviewer, canonical revision and execution compare-and-swap | [Studio approval](../../server/stage-documents.ts), [stage store](../../server/stage-sqlite-store.ts), [research gate](../../server/gate.ts) |
| Model and job invocation | Trusted server composition | Fixture-only model, scoped context provenance, budget reservations, no live worker credential | [stage model](../../server/stage-model.ts), [gateway](../../server/model-provider.ts), [API startup](../../api/src/index.ts) |
| Replay and configuration | Scoped clients and local operator | Metadata-only durable events, bounded provisional buffers, digest-based credential lookup | [event stream](../../server/llm-stream.ts), [auth](../../server/auth.ts) |

## Top abuse paths

1. A collaborator requests another project's run or document. The service checks the project scope and the store looks up the run by both project and run ID.
2. A reviewer submits approval for a document while an author reopens the stage. The write checks the canonical revision and the finished execution revision in the same transaction.
3. A fixture author supplies instruction-like content or a provider returns additional commands. Prompt fencing limits its role, output is schema-checked, and no model capability can call a tool or a research gate.
4. A client seeks stored prompt content through replay or diagnostics. Durable events use closed metadata schemas. Fixture instruction bodies expire while safe receipt fields remain.
5. A worker or collaborator attempts to route evidence to a live provider. Normal Studio runs use a mock gateway, the API startup rejects a provider key, and the generic gateway rejects unsupported data classifications.

## Threat model table

| Threat ID | Threat source | Prerequisites | Threat action | Impact | Impacted assets | Existing controls | Gaps | Recommended mitigations | Detection ideas | Likelihood | Impact severity | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| TM-001 | Authenticated collaborator | Scoped bearer | Reads another project's artifacts or event history | Cross-project disclosure | Context and evidence | Project-scoped routes and SQL | Hosted identity and routing unverified | Verify scope and host permissions before deployment | Scope-denial counts | Low | High | Medium |
| TM-002 | Fixture author or model output | Active draft | Tries to influence tools or research promotion | Unauthorised workflow action | Approvals and journals | Fenced context, closed output schemas, reducer and human gate | Semantic output still requires review | Keep model authority at draft generation | Invalid output and denial counts | Medium | High | Medium |
| TM-003 | Concurrent writer | Finished document | Revokes the validity of an in-flight approval target | Incorrect approval | Stage and artifact history | Atomic execution and document revision comparison | Production approval scope and expiry remain open | Bind production approvals to action, evidence and expiry | Approval target conflict rates | Low | High | Medium |
| TM-004 | Service operator or compromised worker | Future live workload | Sends sensitive inputs to a remote provider | External transfer | Evidence and credentials | Mock-only Studio, API credential denial, no live worker path | Workload and transfer approval have yet to be connected | Require an originating-job grant and a separate content transfer approval | Data-policy denial counts | Low | High | Medium |
| TM-005 | Subscriber or local data reader | Event or store access | Recovers raw input from diagnostics or retained text | Data disclosure | Corrections and context | Closed event schema, logical scrubbing, SQLite permissions | Historical WAL and backups follow host policy | Restrict database backups and apply the approved host retention schedule | Fixture canary regression | Low | Medium | Low |
| TM-006 | Scoped client | Fixture credentials | Exhausts active streams or model capacity | Delayed work | Runtime availability and budget | Bounded streams, deadlines and atomic reservations | Hosted admission and availability targets unverified | Validate expected operator workload in staging | Lease and stream counts | Medium | Medium | Medium |

## Criticality calibration

Critical issues include unauthenticated research promotion or a broadly exploitable participant-data transfer. High issues include cross-project evidence disclosure and provider-key exposure. Medium issues include a scoped denial of service or stale review with limited reach. Low issues include metadata disclosure or transient fixture-only event loss.

## Focus paths for security review

| Path | Why it matters | Related threats |
| --- | --- | --- |
| `server/auth.ts`, `server/llm-http.ts` | Principal scope and event access | TM-001, TM-005 |
| `server/stage-documents.ts`, `server/stage-sqlite-store.ts` | Independent approval and atomic finalisation | TM-002, TM-003 |
| `server/model-provider.ts`, `server/stage-model.ts` | Content policy, budget and provider boundary | TM-002, TM-004, TM-006 |
| `server/llm-sqlite-store.ts`, `server/llm-stream.ts` | Retention, scoped replay and durable metadata | TM-005, TM-006 |
| `api/src/index.ts`, `api/src/jobs/research-handlers.ts` | Consent recheck and disabled external model dispatch | TM-004 |

All four runtime boundaries are represented above. The release assessment depends on the actual hosting, credential rotation and operator access supplied for Phase 12.
