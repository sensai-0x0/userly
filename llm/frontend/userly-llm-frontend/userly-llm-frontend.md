# Userly frontend LLM integration

## Scope
Contract-driven React/Vite frontend integration, not a new visual redesign or backend implementation. Preserve existing design decisions, navigation and domain contracts. Backend remains authoritative for execution, permissions and persistence. Canonical states: INACTIVE, ACTIVE, FINISHED, ERROR. Approval, queue and connection status are separate dimensions.

## Execution rules
Read repository governance and current design plans. Coordinate file ownership with the redesign workstream; use an isolated worktree. Do not modify backend contracts unilaterally. FE-00 can begin immediately; FE-01 requires published backend phase 02 contracts or explicitly provisional fixtures. FE-02–10 may proceed with validated mocks. FE-11 requires backend phase 12 and explicit authorisation. FE-12 follows live integration. Security, accessibility and tests apply from the first phase.

Each child task is initially unverified. Inspect → implement → test → evaluate → refine → promote validated knowledge. Record evidence, changed files, test commands, risks and decisions at every gate. Do not merge protected branches without approval.

## Phase index
- [FE-00: Architecture reconciliation](phase-00.md)
- [FE-01: Contracts and mock services](phase-01.md)
- [FE-02: Intelligence state management](phase-02.md)
- [FE-03: AI-native Studio](phase-03.md)
- [FE-04: Conversation and input](phase-04.md)
- [FE-05: Streaming and execution](phase-05.md)
- [FE-06: Living artifacts](phase-06.md)
- [FE-07: Evidence and knowledge](phase-07.md)
- [FE-08: Execution controls and recovery](phase-08.md)
- [FE-09: Intelligence settings](phase-09.md)
- [FE-10: Motion and accessibility](phase-10.md)
- [FE-11: Live backend integration](phase-11.md)
- [FE-12: Evaluations and release](phase-12.md)

---

# FE-00: Architecture reconciliation

**Status:** UNVERIFIED

**Dependencies:** None

## Parent task
Inspect AGENTS.md, CLAUDE.md, ADRs, redesign plans and existing Studio implementation.

## Child tasks
- [ ] **FE-00.01** Inventory components, routes, clients and state ownership.
- [ ] **FE-00.02** Identify overlap with active redesign and agree file ownership.
- [ ] **FE-00.03** Map backend phases and contract dependencies.
- [ ] **FE-00.04** Record baseline screenshots and browser tests.
- [ ] **FE-00.05** Document integration boundaries and unresolved decisions.

## Acceptance gate
Approved ownership map; no competing design system or execution authority.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-01: Contracts and mock services

**Status:** UNVERIFIED

**Dependencies:** FE-00; backend phase 02 contracts

## Parent task
Develop against the backend contract rather than speculative endpoints.

## Child tasks
- [ ] **FE-01.01** Consume canonical schemas from backend phases 01–02.
- [ ] **FE-01.02** Define typed client adapters in src/research/ using existing clients.
- [ ] **FE-01.03** Create synthetic fixtures for all four states and event sequences.
- [ ] **FE-01.04** Provide mock transport with latency, disconnect and failure scenarios.
- [ ] **FE-01.05** Add contract compatibility checks and version negotiation.

## Acceptance gate
Fixtures validate against canonical schemas; mock mode cannot silently activate in production.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-02: Intelligence state management

**Status:** UNVERIFIED

**Dependencies:** FE-01

## Parent task
Maintain server-authoritative state and separate presentation state.

## Child tasks
- [ ] **FE-02.01** Reuse workflow execution reducer and machine where appropriate.
- [ ] **FE-02.02** Scope cache and conversation state by tenant, project, stage and run.
- [ ] **FE-02.03** Implement event sequence deduplication and stale-event rejection.
- [ ] **FE-02.04** Reconcile snapshots after reconnect and reload.
- [ ] **FE-02.05** Separate draft input, selection and panel state from durable execution state.
- [ ] **FE-02.06** Test concurrent runs and project switching.

## Acceptance gate
Reload and out-of-order events converge to server state; no cross-project leakage.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-03: AI-native Studio

**Status:** UNVERIFIED

**Dependencies:** FE-02

## Parent task
Extend the existing Studio and preserve the redesign visual language.

## Child tasks
- [ ] **FE-03.01** Map existing Studio components and reuse shell/navigation.
- [ ] **FE-03.02** Create adaptive conversation, artifact and contextual inspector regions.
- [ ] **FE-03.03** Expose current objective, stage and next meaningful action.
- [ ] **FE-03.04** Provide selection-aware context and evidence access.
- [ ] **FE-03.05** Design empty, loading, unavailable and populated states.
- [ ] **FE-03.06** Preserve deep links and responsive layouts.

## Acceptance gate
A researcher can locate context and start a task without navigating technical configuration.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-04: Conversation and input

**Status:** UNVERIFIED

**Dependencies:** FE-03

## Parent task
Make the composer a contextual research interface.

## Child tasks
- [ ] **FE-04.01** Support multiline input, accessible submission and draft preservation.
- [ ] **FE-04.02** Attach permitted documents and selected artifacts with visible context.
- [ ] **FE-04.03** Display conversation history and pending messages.
- [ ] **FE-04.04** Provide edit, retry and contextual follow-up actions.
- [ ] **FE-04.05** Expose only decision-critical clarification questions.
- [ ] **FE-04.06** Validate attachments and render model text safely.

## Acceptance gate
Keyboard and pointer journeys work; context is explicit; no raw HTML execution or lost drafts.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-05: Streaming and execution

**Status:** UNVERIFIED

**Dependencies:** FE-04

## Parent task
Represent real backend activity rather than invented progress.

## Child tasks
- [ ] **FE-05.01** Consume typed SSE or existing event transport.
- [ ] **FE-05.02** Render text deltas with bounded update frequency.
- [ ] **FE-05.03** Display task and artifact events with accessible announcements.
- [ ] **FE-05.04** Handle terminal events, reconnect, event replay and stream expiry.
- [ ] **FE-05.05** Show actual activity without fabricated percentages or hidden reasoning.
- [ ] **FE-05.06** Reconcile final validated artifact against streamed draft.

## Acceptance gate
Duplicate and interrupted streams converge correctly; terminal state matches server snapshot.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-06: Living artifacts

**Status:** UNVERIFIED

**Dependencies:** FE-05

## Parent task
Make research outputs editable, persistent and reviewable.

## Child tasks
- [ ] **FE-06.01** Reuse workflow document and artifact contracts.
- [ ] **FE-06.02** Render supported structured research outputs and safe Markdown.
- [ ] **FE-06.03** Support section-level refinement and selection-aware actions.
- [ ] **FE-06.04** Implement save status, version comparison and conflict handling.
- [ ] **FE-06.05** Distinguish provisional, validated and approved artifacts.
- [ ] **FE-06.06** Expose approval actions only when permitted.
- [ ] **FE-06.07** Support export using existing backend capabilities.

## Acceptance gate
Edits survive reload; conflicting changes are not overwritten silently; approval remains server-authorised.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-07: Evidence and knowledge

**Status:** UNVERIFIED

**Dependencies:** FE-06

## Parent task
Connect research outputs to their provenance.

## Child tasks
- [ ] **FE-07.01** Expose source references and evidence inspectors.
- [ ] **FE-07.02** Distinguish observations, hypotheses and interpretations.
- [ ] **FE-07.03** Reuse DependencyGraph and ChangePropagation where appropriate.
- [ ] **FE-07.04** Show missing evidence, contradictions and stale findings.
- [ ] **FE-07.05** Provide accessible list alternative to graph.
- [ ] **FE-07.06** Connect approved findings to product decisions and outcomes.

## Acceptance gate
Every supported evidence reference resolves or shows an explicit unavailable state; graph is keyboard-accessible via alternative.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-08: Execution controls and recovery

**Status:** UNVERIFIED

**Dependencies:** FE-07

## Parent task
Give users predictable control over long-running intelligence tasks.

## Child tasks
- [ ] **FE-08.01** Implement cancel and stop controls against server contracts.
- [ ] **FE-08.02** Display queued instructions with explicit delivery status.
- [ ] **FE-08.03** Support steering only at backend-supported boundaries.
- [ ] **FE-08.04** Implement retry and resume with checkpoint visibility.
- [ ] **FE-08.05** Map typed exceptions to actionable messages.
- [ ] **FE-08.06** Prevent duplicate submissions with idempotency support.
- [ ] **FE-08.07** Preserve drafts and valid artifacts during failure.

## Acceptance gate
Cancellation races, failed retries and queued instructions are tested; UI never claims unsupported immediate steering.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-09: Intelligence settings

**Status:** UNVERIFIED

**Dependencies:** FE-08

## Parent task
Expose useful preferences without exposing credentials.

## Child tasks
- [ ] **FE-09.01** Display server-reported model capabilities and readiness.
- [ ] **FE-09.02** Offer authorised task profiles and preferences.
- [ ] **FE-09.03** Show usage and budget status when available.
- [ ] **FE-09.04** Provide administrative connection status and recovery links.
- [ ] **FE-09.05** Handle unavailable providers and policy restrictions.
- [ ] **FE-09.06** Keep secrets and provider SDKs out of browser bundles.

## Acceptance gate
Settings reflect actual permissions and capabilities; no secrets in browser storage, logs or assets.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-10: Motion and accessibility

**Status:** UNVERIFIED

**Dependencies:** FE-09

## Parent task
Polish interaction using the existing design system.

## Child tasks
- [ ] **FE-10.01** Audit tokens and reuse existing motion.css and studio.css.
- [ ] **FE-10.02** Animate meaningful state and artifact transitions.
- [ ] **FE-10.03** Respect reduced motion and avoid layout shifts.
- [ ] **FE-10.04** Verify keyboard navigation, focus restoration and screen-reader announcements.
- [ ] **FE-10.05** Check contrast, zoom and responsive layouts.
- [ ] **FE-10.06** Measure rendering performance under streaming load.

## Acceptance gate
WCAG 2.2 AA target verified with automated and manual checks; motion does not obstruct tasks.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-11: Live backend integration

**Status:** UNVERIFIED

**Dependencies:** FE-10; backend phase 12 handover and explicit approval

## Parent task
Replace mocks with verified production transport after backend handover.

## Child tasks
- [ ] **FE-11.01** Require backend phase 12 handover and explicit integration approval.
- [ ] **FE-11.02** Verify authentication, tenant isolation and API compatibility.
- [ ] **FE-11.03** Exercise real task, streaming, artifact and recovery journeys.
- [ ] **FE-11.04** Test network failures, rate limits and expired sessions.
- [ ] **FE-11.05** Validate capability flags and deployment configuration.
- [ ] **FE-11.06** Remove or isolate development-only fixtures.

## Acceptance gate
Live end-to-end journeys pass with controlled model budgets; no silent fallback to mocks.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.


---

# FE-12: Evaluations and release

**Status:** UNVERIFIED

**Dependencies:** FE-11

## Parent task
Verify commercial-quality intelligence interaction.

## Child tasks
- [ ] **FE-12.01** Extend existing Playwright and state-management evaluations.
- [ ] **FE-12.02** Test first-use comprehension, task completion and error recovery.
- [ ] **FE-12.03** Run accessibility, performance and security regression checks.
- [ ] **FE-12.04** Capture before/after screenshots and evidence.
- [ ] **FE-12.05** Document feature flags, rollout and rollback.
- [ ] **FE-12.06** Produce release report with unresolved risks and ownership.

## Acceptance gate
All P0 criteria pass; no critical security, accessibility or data-loss defects; release approval recorded.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.
