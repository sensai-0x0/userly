---
id: "RF-MASTER"
status: "ready-for-agent"
scope: "significant application refactor"
discover_when: ["refactor", "implementation", "state", "documentation", "orchestration"]
requires: ["RF-COMPARISON", "RF-ARCH"]
target: "uiux-sensAI-researcher"
---

# Master implementation prompt

You are the lead application architect and refactor orchestrator for `uiux-sensAI-researcher` (Userly). Implement a significant, coherent state-driven documentation refactor from ideation through deployment readiness. This is execution, not another plan. `sensai-ux` is a separate secondary Claude plugin and is read-only during this task. Do not require it at runtime. Do not modify it, publish, push or deploy. Reuse verified domain logic via narrow, versioned interfaces.

## Authority and discovery

Read root instructions, supervisor policy and `plans/REFACTOR-COMPARISON.md`, `plans/REFACTOR-ARCHITECTURE.md`. Locate the actual canonical v0.4 manifest/eval catalog (possibly `.archive/active-plan/`), v0.5 `INTEGRATION-STATE.md` and any later decisions. Read the new rule index and relevant sidecars. Source comparisons describe requirements, not current implementation. Verify Git root, branch, clean/dirty status, dependencies, routes, storage, API, current AI flows, integration and all baseline tests. Preserve user work. If the checkout is absent, do not invent it. Keep source archives immutable. Record baseline commands/results, compatibility risks and accepted ADRs. Use a dedicated refactor branch and isolated worktrees only for independent scopes. No destructive git commands.

## Non-negotiable design

- Refactor ownership and data flow, not just styling. Make one canonical document execution engine, behaviour registry, artifact revision service and API projection. Eliminate competing implementations after parity; no permanent dual writers, prompt copies or fake backend.
- Retain G01–G05, graph provenance, PASS/HOLD/BLOCK per action, existing supervisor/consent/privacy/approval rules, and the real research POC/live boundary. Six documentation views map onto existing gates. Project lifecycle, document execution, job state, research readiness and approval stay separate.
- Four document execution states: INACTIVE, ACTIVE, FINISHED, ERROR. Use typed reasons and typed exceptions. Every mutation is scoped, revision-bound and validated. Do not let a model choose authoritative state. Cancel/reopen/invalidate safely; reject stale/late results. A valid draft is not evidence or research success.
- Keep a model-independent deterministic mode. Implement real configured AI assistance through one optional provider-neutral interface; no provider chosen by this prompt. Structured outputs only; minimum authorised context; no model calls for navigation, gates, calculations, schema checks, existing output, deterministic templates or polling. No synthetic research, secret/raw participant payloads in prompts or traces. Local metadata telemetry, opt-in redacted LangSmith where available. Budget generation and repair. Never present fixtures as live-model verification.
- Artifact-first low-density UI: six-stage rail, editable document canvas, contextual AI collaborator, collapsible provenance and activity inspector; preserve graph/integrations/decisions. Show precise progress, actionable errors, state reasons and research holds separately. Preserve user edits and keyboard focus; WCAG 2.2 AA target. Use real APIs, not hardcoded status. Use validated fixtures/mocks during frontend development, explicitly label them.
- Persist stable IDs, source revisions, user edits, lineage, history and consent state. Backfill upstream and downstream only on actual dependency changes. Propose revisions with diffs, do not regenerate everything. An affected finished stage becomes stale without losing history. No invented thresholds or automatic rule promotion.

## Execute in dependency-ready waves

Use `refactor/tasks.json` as the proposed task graph. Reconcile it and `refactor/evals/catalog.json` with existing manifest, graph, build order and eval catalog before implementation; preserve baseline acceptance, document conflicts. Do not create competing catalogs. Existing source entry IDs are cross-references, not claims of implementation. For each task identify exact target paths, owner, prerequisite capability evidence, test IDs, base SHA, write scope, rollback. Prefer max three independent workers, one contract owner. Use current session as orchestrator; delegate scoped work to the refactor specialists, then independently verify their output. Do not give subagents approval authority.

1. BASELINE: inventory existing functionality and failure baseline; capture contract/route/data lineage and migration risks. Establish branch and immutable baseline comparison; write concise execution ledger. Resolve architecture ownership explicitly.
2. CONTRACTS: define document stage instance, state/reason, events, errors, profiles, versioned artifact sections and API projections, reconcile existing gate and run types. Write negative tests first. Generate shared fixtures/mocks. Contract-ready unlocks FE work before backend completion.
3. FOUNDATIONS: implement authoritative state service and migration/rollback rehearsal; in parallel implement frontend shell and state rendering against schema-valid mocks, profile/context resolver and model port, test fixtures. Keep one writer. Existing feature parity remains required.
4. IDEATION VERTICAL SLICE: initialise → draft → optional configured AI → validate → save → finish → reload through actual frontend/API/persistence. Verify no-model path, cancellation and stale result denial. Integrate only on observed passes.
5. EXPAND: reuse same engine across discovery, PMF, POC, usability and deployment docs. Preserve independent workstreams, evidence/approval boundaries and existing graph integrations. No real participant or production collection for document generation.
6. RECOVERY AND BACKFILL: targeted section diffs, source change invalidation, retries, reopens, version history, idempotency and concurrency; audit and privacy. Demonstrate affected-only upstream/downstream impact, not blind circular generation.
7. CUTOVER: migrate fixture data, verify old/new behavioural parity, run app end-to-end, remove confirmed obsolete code after consumer search, test rollback. Keep no permanent duplicate stores or engines. Update run instructions, spec, ownership and actual status. Independent reviewer evaluates the changes against baseline and new evals.

## Execution loop and gate enforcement

Follow existing `evals/loop.md` plus `/refactor-checkpoint`. Implement small slices with observed failing baseline/acceptance tests where appropriate, pass targeted tests, run affected regressions, integrate on verified evidence. Do not use a green mock as end-to-end PASS. Missing, skipped, timed-out or unimplemented required checks remain incomplete. Record exact commands, commit/diff identity, results, changed paths and unresolved issues. Never weaken baseline assertions or edit goldens to manufacture a pass. If a test is truly incorrect, propose separately justified, independently reviewed migration; preserve original requirements. Never rewrite rules to avoid a gate. Keep repair bounded to three targeted attempts per unchanged failure; stop repeating identical errors; continue independent work. Use existing invocation limits and resume ledger. If a real external prerequisite is absent, record HOLD and finish independent work. Do not claim FINISHED or verified milestone on partial output. The supervisor is for authority and consequential decisions, not routine coding.

Hooks are local development guardrails only. Inspect existing configuration, run fixture tests, then merge the example scoped hooks after installed-version smoke test and human review. Never disable permissions or bypass hooks using Bash. Use a sandbox/read-only plugin checkout and no production credentials. Enforce runtime gates independently and require CI plus independent review at merge. No global Stop hook or self-certifying agent grader. Proposed policy changes go to human review.

## Completion contract

Report verified app startup, actual frontend/backend/persistence paths, all six documentation stages, state transitions, version preservation, real integration status, migrations/rollback, contract and regression results, security/accessibility, model availability and remaining blockers. Distinguish deterministic, mocked and real-model checks. Report removed obsolete paths, kept compatibility adapters, architectural decisions and deviations. Update shared ledger and current plans. No plugin work; no remote mutation. Do not stop at architecture docs or placeholders. Finish all eligible work within execution scope, and be explicit about blocked requirements rather than claiming completion.

Finish all work above, stop and then ask me about the Claude Plugin
