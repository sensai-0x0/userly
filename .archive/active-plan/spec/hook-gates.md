# Hook and phase-gate plan | v0.2

Status: proposed implementation specification; neither native hooks nor the runtime gate engine is installed or executed by this archive. Source: pre-PRD sections 2, 3, 5, 7, 8; expands existing GATES, RUNNER and SUPERVISOR requirements. Claude Code hook reference: https://code.claude.com/docs/en/hooks.

## 1. Minimal lifecycle

| Hook / control | When | Responsibility |
|---|---|---|
| PreToolUse | Relevant tool action before execution | Call shared policy for registered research execute/finalise requests; deny disallowed actions and report missing prerequisites. |
| PostToolUse | Relevant tool completes | Validate changed research artifact or command result; return concise correction and leave invalid output unpromoted. |
| Runtime gate (not a Claude hook) | Before every registered action and before checkpoint commit | Enforce the same policy in CLI, API, workflow and adapter entry points, regardless of Claude availability. |

Use one command hook adapter and two event registrations, not one handler per phase. No global Stop, prompt/agent-based hooks, repeated full test runs or per-agent hook duplication. Normal unrelated development and read-only planning must not trigger research gate checks. The runtime, not PostToolUse, prevents invalid promotion; a post-action hook cannot undo a tool call. Claude Code hooks are a development guardrail, not a security boundary. Limit shell/network/file access and MCP permissions independently; do not rely on parsing arbitrary shell commands. No production mutation credentials in the development environment. External writes run only through scoped approved adapters which recheck approvals immediately before executing. A missing/crashed hook never grants runtime authority.

## 2. Five phase policies

| ID | Entry to execute | Exit to validated checkpoint | Human-only boundary | HOLD fallback |
|---|---|---|---|---|
| G01 Current state | Authorised repo scope and resolved pinned commit; goals may be unknown | Snapshot, graph, provenance, UX inventory/maturity with explicit gaps | Resolve missing repository authorisation | Request scope or pin; prepare local plan |
| G02 Discovery | Study objective and authorised inputs; consent before real collection/import | Neutral survey pack, provisional segments/personas and evidence register with sample size, missingness and limitations | Survey publication; consent is participant-specific | Draft questions or import permitted evidence; no synthetic participants |
| G03 PMF | Defined problem/user-need hypothesis; authorised evidence for analysis | Falsifiable hypothesis, method, experiment criteria, signal register and evidence limitations; POC scope draft | Agree consequential thresholds and proposed experiment launch where applicable | Draft hypotheses; do not infer validated PMF |
| G04 POC & usability | Agreed hypothesis, testable journey, protocol and consent for participant testing | Flow and accessibility results where app available; manual/participant findings separated; decision memo and local issue draft traceable to evidence and code | Protocol agreement and consequential changes or external write-back | Build/test fixtures or draft protocol; missing real evidence prevents research POC completion |
| G05 Live UX | Usable deployment, approved event plan/instrumentation, consent/privacy and retention controls; replay off unless separately approved | Validated event quality, friction register, evidence-linked backlog, before/after comparison or explicit baseline pending | Live instrumentation, changes to collection scope and publication/write-back | Draft event plan; no live capture |

Phase 2 and 3 may begin on partial authorised inputs in parallel with phase 1. Phase 4 implementation may proceed while evidence is collected, but its real research execution gate is mandatory. Phase 5 is post-POC; policy fixtures can be tested locally with no live service. Evidence-gathering is not proof of PMF; completion of an individual artifact is not completion of a research phase. A real POC exit requires consented real participant evidence, validated goal-to-action traceability and history-preserving refresh; where no running app exists, mark browser/accessibility checks not run with reasons, do not imply they passed. Keep design-only work available under HOLD, not under a denied access scope.

## 3. Gate contract

Use one deterministic function `evaluate_gate(action, context) -> GateResult`; exact implementation signatures may be selected by the implementation agent. Context includes project, run, gate, action (`draft`, `execute`, `finalise`), pinned revision, artifact/evidence references, policy version and scoped approval references. Result includes `gate_id`, `action`, `status` (PASS/HOLD/BLOCK), stable reason codes, missing prerequisite IDs, next action, input digest and policy version. Log only redacted metadata; do not log hook stdin, commands, transcripts, participant responses, credentials or source content.

PASS permits only the evaluated action, never broader scope. HOLD means an allowed action lacks a prerequisite or human review; return one consolidated request and preserve safe drafts. BLOCK means a forbidden, unauthorised or structurally invalid action; no side effect or promotion. Example reasons: REPO_SCOPE_MISSING, COMMIT_NOT_PINNED, OBJECTIVE_MISSING, CONSENT_REQUIRED, THRESHOLD_UNSET, PROTOCOL_NOT_AGREED, DEPLOYMENT_UNAVAILABLE, APPROVAL_MISSING, APPROVAL_EXPIRED, PROVENANCE_INVALID, POLICY_STALE, SCOPE_DENIED. Unknowns are explicit. Do not treat an LLM response, a hook exit code or an ordinary tool permission prompt as project approval.

Approval records bind authenticated reviewer, action, project, payload digest, evidence, scope and expiry; recheck at execution. Changes to approved payload or policy invalidate relevant approvals. Use `SUPERVISOR.md` only for human decision boundaries or consequential ambiguity, not routine validation. Hold on unresolved evidence; never repeatedly prompt or retry a human decision. Recheck only when relevant inputs change or approval arrives. No phase requires a model call.

## 4. Integration and native hook behaviour

- Plan target `.claude/settings.json` with command hooks `PreToolUse` and `PostToolUse` sharing `.claude/hooks/gate.py`. Start with Bash and Write/Edit matchers only when relevant registered commands/artifact locations are present; add explicitly authorised MCP tool names only when integrated. Non-research actions return success promptly. No catch-all shell regex as an authorisation mechanism.
- PreToolUse consumes Claude Code event JSON, checks registered action identity and approved scope, uses exit 2 with redacted stderr or documented `permissionDecision: deny` for HOLD/BLOCK; normal tools still obey Claude Code permission settings. Do not emit allow overrides. Unrecognised risky routes remain denied by independent permissions/adapter design.
- PostToolUse validates relevant artifacts; concise reason feedback on failure; leave artifact draft/unpromoted and let the runner enforce the exit gate. No automatic destructive rollback or repeated global stop hooks.
- Enable hooks only after the adapter is installed and fixture tests pass. Verify effective settings and run harmless smoke tests inside installed Claude Code. Use explicit phase checkpoints through the runner, not inferred phase changes from chat content. Hooks may provide feedback but are not guaranteed to run for non-Claude processes or after interruptions.

## 5. Parallel implementation and positive feedback

1. Implement GATE_POLICY and GATES with deterministic fixtures before adding native hook registration; retain existing ROUTER/RUNNER dependency order.
2. Implement HOOK_ADAPTER, TEST_GATES and TEST_HOOKS; activate HOOK_SETTINGS after review, fixture tests and installed-Claude smoke test. CI runs fixtures without Claude or model credentials.
3. Wire commands and agent rules to check the relevant policy when executing and before finalising; no extra approval for reversible local drafting.
4. On a relevant commit, goal, evidence or consent change, invalidate only affected checkpoints and preserve history. Re-run dependent gates; use the graph to route new research work, not to erase previous evidence.
5. Aggregate redacted reason codes, avoidable holds, validation failures and time-to-insight for SIA review. Propose changes with fixture/evaluation evidence; human approval is required before promoting rules. Acceptance is not proof of correctness.

## 6. Minimum test cases

- G01 authorised repo with missing goals passes snapshot with unknowns; unauthorised repo cannot be read.
- G02 drafting without participants passes; unconsented capture/import and unapproved publication cannot execute.
- G03 overlaps discovery; missing actual evidence permits a draft but not validated PMF or consequential decisions.
- G04 missing journey/protocol holds execution; synthetic fixtures cannot complete real research; invalid provenance cannot finalise.
- G05 missing consent, deployment or scoped instrumentation approval prevents collection; disabled replay stays off.
- Expired or changed-payload approvals fail; direct CLI/API bypass attempts fail; changed revisions re-evaluate only affected gates; repeated calls are idempotent.
- Native pre-hook denies a harmless fixture action, post-hook reports invalid artifact, unrelated actions no-op; malformed hook input or missing gate state cannot grant action authority. No LLM calls or secret/participant logs. Verify runtime denies unauthorised actions even if hooks are disabled.

Open decisions remain in `spec/open-decisions.md`: exact maturity thresholds, consent/retention rules, reviewer identity, artifact schemas and local path/command allowlists. Do not invent thresholds or activate untested settings.
