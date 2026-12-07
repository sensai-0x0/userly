---
id: "RF-ARCH"
status: "proposed"
depends_on: ["RF-COMPARISON"]
discover_when: ["state", "architecture", "API", "UI", "migration", "artifact"]
---

# Target architecture and cutover

```mermaid
flowchart TD
 UI[Artifact-first workspace] --> API[Existing scoped API + action dispatcher]
 API --> S[Documentation state service]
 S --> G[Existing G01–G05 gate engine]
 S --> C[Context and dependency resolver]
 S --> R[Existing run service]
 R --> P[Versioned behaviour registry]
 P --> T[Deterministic templates]
 P --> M[Optional model adapter]
 T --> V[Schema + evidence validation]
 M --> V
 V --> A[Transactional artifact revision and checkpoint]
 A --> E[Redacted events / projection]
 E --> UI
 A --> C
 G --> R
```

## Ownership and execution

Use one authoritative store and one action dispatcher. Key stage instances by project, stage key and subject (e.g. journey/study); allow distinct studies concurrently. A stage has revision, input digest, active run ID, state/reason, checkpoint and links to artifact versions. Stage states use `refactor/contracts/document-state.json`. A FINISHED historical revision does not imply current freshness. Only one active run per stage instance unless an explicit, separately tested concurrent-section design exists. Input changes while ACTIVE cancel/supersede the run; stale completion cannot promote. Editing an already finished artifact requires a new draft revision, revalidation, and an explicit reopen. Approval remains per scope/digest/expiry. A missing model/config is a HOLD before starting, not a retry storm. Mid-run failure is typed ERROR. Waiting for clarification is ACTIVE but does not consume model calls. Cancellation is INACTIVE/CANCELLED; late results rejected.

Atomic promotion: authenticate actor/project; check expected revision, current run ID, input digest and behaviour/profile version; validate output and relevant gates; commit artifact and checkpoint + state + outbox event together. On failure keep last persisted valid artifact, partial draft separate. Retry creates new run identity linked to prior run, with stable action idempotency and maximum attempt count. Never replay uncertain external effects; current scope is drafting only. Use polling first, SSE if existing or justified, sequence cursor and reload on gaps. Server state authoritative; no client-side permission calculations.

## Stage profiles

The six reference profiles are in `refactor/contracts/behaviour-profiles.json`. Version profiles and artifact schemas. Compose prompt from global policy + stage profile + specific operation + minimum authorised context + target section + output schema. LLM may propose a patch or question, not transitions/approval. Use structured output and deterministic validation; provider selection stays configurable. Never feed untrusted source as instructions. Keep system-generated text distinct from user edits and evidence; expose operation summaries, not hidden reasoning. Context resolver uses stable IDs and versions, asks only decision-critical questions, retains unknowns. No model call on view mount, polling, gate evaluation, template render, dependency refresh, simple validation or opening finished output. Trace metadata: run/project pseudonymous ID, profile/version, operation, token counts/latency, result/error, no raw content. If LangSmith is used, enforce opt-in, redaction, caps and no raw sensitive data; local trace always works.

## UI and integration contract

Use one project header + stage rail + document canvas + contextual assistant + collapsible evidence/activity inspector. Keep overview, graph, integrations and decisions reachable. Show four execution states and a separate readiness/approval explanation (not colour alone). ACTIVE reasons must distinguish waiting/generating/validating; only running work animates. Preview AI section patches as diffs before replacing user text. Preserve editor focus, selection and unsaved drafts across refreshes/stream updates. Use WCAG 2.2 AA target, keyboard navigation, reduced motion, readable contrast, status announcements throttled by meaningful event. No fabricated percentages. Maintain real vs synthetic data markings. Integrations view retains configured/authorised/health distinction; local Git/CSV, PostgreSQL, GitHub read and browser checks per existing spec; external collection/write-back stays gated; optional PostHog, Penpot, Formbricks, Linear/Jira and tracing do not block docs. Never falsely label connectors connected.

## API additions (proposed, reconcile with v0.5 §5)

Prefix `/api/v1/projects/{project_id}`. Reuse `/state` with `documentation_stages[]`, `revision`, `next_actions`, and existing phase projections. `GET /documentation/profiles` read-only versioned stage definitions (or existing registry route). `POST /runs` accepts registered `document.start`, `document.reopen`, `document.regenerate_section`, `document.validate`, with stage instance, subject, expected revision, operation and idempotency key; existing gate evaluator remains authoritative. `POST /runs/{id}/input`, `/cancel`, `/retry` (reuse where already present), `GET /runs/{id}`, `/events?after=cursor`. `GET /artifacts/{id}` and `GET /artifacts/{id}/revisions`; `PATCH /artifacts/{id}` with If-Match and section patch. Prefer existing equivalents; no duplicate endpoint namespace for identical actions. Validation can be local; no model required. Errors: structured code, retryable, safe message, request/run ID, revision; 409/412 stale or conflicting input, 403 deny, 422 invalid schema, 429 throttled, 503 unavailable; HOLD is structured non-execution per existing API conventions. Never expose prompts, secrets or raw stack traces.

## Migration and removal

1. Inventory real code, dependency graph, routes, current persistence, data volumes, tests and plugin consumers; baseline actual commands. Record legacy-to-target map and accepted exceptions. Preserve existing user changes and original source archives. Freeze behavioural acceptance criteria, not all implementation details.
2. Build canonical contract and migration fixtures. Backfill from existing project/phase/run/artifact records, preserve identifiers, source revisions, audit and approval lineage; unknowns remain unknown. Never infer FINISHED from existing draft presence or a research gate PASS. If state ambiguous, mark INACTIVE/REVIEW_REQUIRED or preserve old record read-only with migration diagnostic. No production migration. Rehearse rollback on synthetic copy, including consent redactions; do not resurrect withdrawn data.
3. Introduce new code behind a reversible development switch where migration risk warrants it. One writer per entity, read adapters only during cutover; do not build permanent dual writes. Validate existing and new data against one contract. Contract tests release frontend parallel work.
4. Complete ideation vertical slice with real backend persistence and mocked model; then test an opt-in configured model if available. Expand stages through same services, not six engines. Add recovery and dependency refresh. Integrate with graph and existing phase gates.
5. Cut over only after parity and independent review. Remove obsolete routes/state handlers/prompt copies only after finding all consumers, validating migrations and passing regression suites. Maintain redirects or compatibility where required. Remove temporary switch/legacy adapters when verified safe. Record removed paths and rationale. No big-bang deletion and no permanent shadow architecture.
6. Rollback: revert feature switch/code only if persisted schema compatible; otherwise use rehearsed migration recovery on authorised backup, preserving newer user content. Escalate irreversible operations. No production deploy or push.

## Proposed logical runtime tree (adapt to actual repo)

```
contracts/                 # canonical OpenAPI + generated schemas + fixtures
backend/                   # or existing Python/TS server root
  domain/documentation/    # state, events, policies, section/revision contracts
  services/                # context resolver, generation, validation, refresh
  adapters/model/          # provider-neutral port, deterministic fixture, tracing
  api/                     # existing dispatcher, state projection, artifact edits
  persistence/             # transaction/revision/outbox; existing DB owner
db/migrations/             # migration + rollback rehearsal
src/                       # existing React frontend root
  features/research/       # stage rail, artifact editor, AI pane, status/recovery
  features/integrations/   # capability and health presentation
  api/                     # generated client, mocks, event reconciliation
  components/              # reuse existing design primitives and graph
config/                    # approved profile/policy config; no credentials
tests/                     # state, contract, concurrency, integration, browser
```

Do not create these directories blindly. Existing target path authority, package manager, testing stack and plugin boundaries take precedence unless a documented refactor decision supersedes them.
