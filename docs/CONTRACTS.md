# Userly backend contracts

TypeScript and Zod define the runnable contracts. Run `bun run --silent contracts` to print the current JSON Schema catalog and versioned phase map. The export describes structure. Runtime refinements, project scoping, role checks, provenance and consent checks run in the owning code. The local HTTP transport exports additional wire contracts without changing the workflow policy version.

| Boundary | Authority | Explicit contract |
| --- | --- | --- |
| Research intake | [Engine context schemas](../packages/research-engine/src/schemas/context.ts), [intake](../packages/research-engine/src/intake/missing-fields.ts) | `ResearchContextDraft` allows incomplete intake. `ResearchContext` carries the decision, questions, audience, type, constraints and privacy posture. Mixed-methods and sampling have their own validation. |
| Methods and sampling | [Method selection](../packages/research-engine/src/methods/select.ts), [sampling](../packages/research-engine/src/sampling/plan.ts) | Deterministic plans, unresolved inputs, sourcing, and limitations from an intake context. Planning produces no participant evidence. |
| Research evidence and content review | [Engine schemas](../packages/research-engine/src/schemas/), [brief validator](../packages/research-engine/src/validate/brief.ts), [review guard](../packages/research-engine/src/review/guard.ts) | Evidence items carry stable IDs, kind and source pointers. Brief claims cite resolvable evidence. Independent review judges whether citations support the claims. |
| Engine file state | [Checkpoint](../packages/research-engine/src/schemas/checkpoint.ts), [feedback](../packages/research-engine/src/schemas/feedback.ts) | File checkpoints and append-only feedback retain their engine contracts. Approval and lifecycle events for Userly go through the application runner. |
| Project and phase state | [Workflow state machine](../src/workflow/machine.ts), [runtime schemas](../src/workflow/contracts.ts) | Each project has a unique ID, mode (`fixture` or `research`), monotonic revision, phase records, artifacts and consent records. The state machine defines allowed actions, prerequisites and roles. |
| Workflow artifact, approval and consent | [Artifact schemas](../src/workflow/artifacts.ts), [gate and transition rules](../server/gate.ts), [domain checks](../server/verify.ts) | Write commands select the payload schema by transition. Artifacts carry project-local IDs, author, revision, digest, lineage, supersession and review metadata. Reviews target the active artifact ID and digest. Consent is bound to a protocol, expiration and phase. The policy's full approval scope and expiry are unfinished. |
| Runtime commands and durable history | [Runner](../server/runner.ts), [store port](../server/store.ts), [SQLite implementation](../server/sqlite-store.ts) | `assess` returns `PASS`, `HOLD` or `BLOCK` for a command. `execute` applies the gate before committing. Each successful write compares the expected revision and appends a journal entry atomically. A per-project key is reserved for retries. Audit records capture denial metadata. |
| Identity and scope | [Principal schema and scope checks](../server/auth.ts) | Local scaffolding maps bearer token hashes to author or reviewer principals and explicit project scopes. The runner consumes a trusted principal. The HTTP transport authenticates the caller before passing the principal to the runner. |
| Workbench drafts and optional assistance | [Browser store](../src/research/workspace.ts), [assistance port](../server/assistance.ts) | Browser drafts use their own v1 local format. Assistance uses phase-state metadata, marks suggestions as untrusted and has no mutation capability. |

## Integration gaps that affect correctness

- Userly still needs a durable intake record and a validated bridge from Sensai `EvidenceItem` IDs and review records to workflow artifacts. A `scopeRef`, `sourceRef` or other identifier accepted by a schema still needs a lookup and an authorisation check.
- The workspace browser issues independent draft and read-only snapshot checks. Workflow execute, finalise and authorisation belong at the runner boundary. The other inherited server gate was omitted because it duplicated that policy and had no callers.
- `workflow-2` is exposed by the machine and gate result. SQLite currently validates rows against the current schema and has no persisted workflow version or migration contract. The HTTP transport paginates journal reads by revision and audit reads by offset.
- Workflow `fixture` and `research` are distinct labels in the schema. Enforcement of evidence eligibility, fixture segregation, policy version, human approval binding and replay behaviour is part of the [high-priority triage](../plans/GAPS.md).

The [inherited manifest](../.archive/active-plan/spec/manifest.json) and [gate policy](../.archive/active-plan/spec/hook-gates.md) remain requirements references. Their implementation status is tracked by [Userly state](../plans/STATE.md).

## Local HTTP v1

The runtime schemas live in [http-contracts.ts](../src/workflow/http-contracts.ts). Node serves `/api/v1` on loopback. Vite development and preview proxy that path. All project routes use scoped bearer credentials and return private, uncached responses. Requests with bodies use JSON up to 512 KiB. Errors include `code`, `message` and `missing`.

| Method and path under `/api/v1` | Result |
| --- | --- |
| `GET /health` | Service status and workflow policy version |
| `GET /contracts` | JSON Schema of the HTTP transport and workflow |
| `POST /projects` | Create an explicitly synthetic fixture with a scoped author credential |
| `GET /projects/:id` | Project identity, mode and revision, role, phase summaries, and artifact and phase counts |
| `GET /projects/:id/phases/:phase` | Dependencies and current actions with stages, roles and reviewed artifact requirements. Eligibility remains with the gate. |
| `GET /projects/:id/artifacts` | Artifact metadata by phase, kind and lifecycle status |
| `GET /projects/:id/artifacts/:artifactId` | Exact artifact revision and digest, direct inputs, direct dependents, and unresolved input IDs |
| `GET /projects/:id/journal` | Committed transition metadata with idempotency keys and command digests omitted |
| `GET /projects/:id/audit` | Redacted denied-attempt metadata for a scoped reviewer |
| `POST /projects/:id/assess` | Evaluate a fixture command against its expected revision without writing |
| `POST /projects/:id/commands` | Execute through the runner for a fixture project. Identical retries from the same authorized actor return the original journal outcome and the current summary. |

Artifact listing supports `phase`, `kind`, `status=all|active|superseded`, `beforeRevision` and `limit`. Results run newest first. Pass `nextBeforeRevision` unchanged for the next page. Journal and audit support `after` and `limit`. Journal `after` is an exclusive revision cursor. Audit `after` is a zero-based offset into the ordered deny log. Pass `nextAfter` unchanged for the next page. Each list defaults to 25 and permits 1–100. A null cursor ends the result. Artifact response revisions identify the project state used for that response.

Existing research projects support scoped reads. Fixture writes remain synthetic. Repository verification, durable Sensai intake and evidence integration, and production approval binding remain open. The artifact lineage endpoint projects persisted workflow links and cannot establish independent evidence validity. The local draft graph remains a separate goal-to-action model.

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
