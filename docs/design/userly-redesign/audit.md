---
id: USERLY-REDESIGN-P0-AUDIT
title: Phase 0 audit and baseline
status: accepted
updated: 2026-12-07
branch: feat/redesign
---

# Phase 0: audit and baseline

This audit records what the workbench does today, where each capability moves in the redesign, and the evidence later phases are compared against. It was produced by reading the code under `src/`, `server/` and `api/`, running the full check suite, and capturing every legacy route with [`tests/browser/audit-capture.spec.ts`](../../../tests/browser/audit-capture.spec.ts).

## 1. Baseline checks

| Check | Result |
| --- | --- |
| `bun run test` (Node 24.7) | 70 passed, 0 failed |
| `bun run build` (typecheck and Vite build) | Passed. The largest chunks are `DependencyGraph` 445 kB (Cytoscape), `planning` 385 kB, `index` 353 kB (109 kB gzip) |
| `playwright test` (Chrome) | 18 of 18 passed. `@axe-core/playwright` was missing from `node_modules` until `bun install` was run. The lockfile was already correct |
| Audit capture | 32 captures (16 routes × desktop 1280px and phone 390px). Screenshots and raw metrics are in [`evidence/phase-0-baseline/`](evidence/phase-0-baseline/) |

### Route evidence

Cold-load time is measured from `about:blank` to the first visible `main h1` against the local preview server. It varies between about 25 ms (cached overview) and 875 ms (lazy chunks) and is a regression guard, not a performance budget. "Chrome controls" counts focusable controls outside `main`.

| Route | DOM nodes | Chrome controls (desktop / phone) | Serious axe findings |
| --- | ---: | ---: | --- |
| `#overview` (no project) | 296 | 13 / 4 | `label-content-name-mismatch` ×5 (phase links) |
| `#overview` (project) | 341 | 19 / 5 | `color-contrast` (project card step count), `label-content-name-mismatch` (mini map) |
| `#project/*` (6 tools) | 314–384 | 20 / 5 | `color-contrast` ×2 (project card, "Up next" caption) |
| `#map` | 442 | 19 / 4 | `color-contrast` ×2, `label-content-name-mismatch` ×9 (map nodes) |
| `#studio`, `#runtime` | 310–315 | 20 / 5 | `color-contrast` ×2 |
| `#G01`–`#G05` | 567 | 20 / 5 | `color-contrast` ×2, `label-content-name-mismatch` ×5 |
| `#methodology`, `#plan` | 345–529 | 20 / 5 | phone: `scrollable-region-focusable` |
| `#evaluations` | 480 | 20 / 5 | `color-contrast` ×2 |

No route overflowed horizontally at 390px.

## 2. Inventory

### 2.1 Routes and capabilities

| Legacy hash | View | Capability | Audience | Data authority |
| --- | --- | --- | --- | --- |
| `#overview` | Welcome or project home | Start research, next-step focus card, mini map, recent drafts | Author | Browser draft |
| `#project/intake` | Research intake | Decision, product, audience, journey, hypotheses; methods and sampling; download `context.json` | Author | Browser draft |
| `#project/repository` | Repository snapshot | Pin a public GitHub commit or the synthetic sample, filter files, link the journey file, revision history | Author | Browser draft |
| `#project/graph` | Evidence graph | Cytoscape trace of goal → decision → journey → code → evidence, node inspector | Author, reviewer | Browser draft (derived) |
| `#project/drafts[/kind]` | Research drafts | Six deterministic drafts with gate status, save, download, saved history with stale marking | Author | Browser draft |
| `#project/validate` | Evidence checks | Local brief and citation validation | Author, reviewer | None (stateless) |
| `#project/propagate` | Change propagation | Backward and forward revision plan with human/agent views | Author, agent | None (pure plan) |
| `#map` | Project map | Six lanes, nine steps, dependency edges, settled meter | Author | Browser draft (derived) |
| `#studio[/stage]` | Research studio | Six documentation stages with execution state, collaborator, questions, sections, conflicts, approval, export | Author, reviewer | Authoritative (stage API) |
| `#runtime[/section]` | Workflow API | Phases, artifacts and lineage, history, fixture commands | Operator, reviewer | Authoritative (workflow API) |
| `#G01`–`#G05` | Phase guide | Methodology per gate with filterable specifications | Author | Reference |
| `#methodology[/section]` | Sensai reference | Method and sampling reference | Author | Reference |
| `#plan[/section[/contract]]` | Dual-harness plan | Implementation plan, contracts and files from the archived specification | Engineer | Reference (developer-facing) |
| `#evaluations[/suite]` | Evaluations | Evaluation cases per gate | Engineer, reviewer | Reference |
| any other hash | Falls back to `#G01` | — | — | — |

### 2.2 Capabilities with no user interface

| Capability | Where it lives | Status |
| --- | --- | --- |
| Surveys, participants, invitations, bookings, interviews, recordings, meeting spaces | `api/` (33 operations in `external_openapi.yaml`) | Served by the research API with fake providers only. No browser client. `api/` is mid-refactor to ADR 0004 in the working tree |
| Consent records, deletion requests | `api/` | Same. Consent is not visible anywhere in the workbench |
| Integrations and health checks, metrics, audit events, webhook replay | `api/` | Same |
| Synthesis drafts and evaluation, findings publication | `api/` | Same |
| Multiple projects | `server/` (workflow server) | The browser workspace holds exactly one draft project. The studio and Workflow API connect to one project ID at a time |

### 2.3 User journeys today

1. **First visit.** Welcome → Start research → intake form → save → toast "Next: Pin the codebase" → repository → link file → drafts. Works without a server.
2. **Documentation studio.** Requires a running workflow server, a project ID and a bearer credential typed into a form. Without them the studio is a connect form.
3. **Reviewer.** Must connect to the Workflow API or studio with a reviewer credential. Approval exists only in the studio stage view.
4. **Engineer.** Reads the decision memo or delivery issue draft, the change propagation plan (agent view) and the Plan reference.

### 2.4 Research states in use

| System | States | Source |
| --- | --- | --- |
| Browser project progress | `done`, `drafted`, `next`, `ready`, `waiting`, `blocked` plus `stale` | `src/research/progress.ts` |
| Studio execution | `INACTIVE`, `ACTIVE`, `FINISHED`, `ERROR` × 14 reasons | `src/workflow/execution.ts`, `view-model.ts` |
| Gates | `PASS`, `HOLD`, `BLOCK` | `src/workflow/gate.ts`, `evaluateGate` in `workspace.ts` |
| Workflow phases | `not_started`, `in_progress`, `awaiting_review`, `complete` | `src/workflow/machine.ts` |

### 2.5 Reusable components

`Icon`, `StatusGlyph`, `Tooltip`/`HelpTip`, `Toast`, `StageStrip`, the work card family (`.work-card`, `.work-note`, `.work-details`, `.work-error`), `LifecycleNav`, `StageStateView`, `ArtifactWorkspace`, `CollaboratorPanel`, `Inspector`, `ConflictResolver`, `ActivityPanel`, and the pure view models `projectProgress`, `visibleTools`, `displayStage`.

## 3. Findings

### 3.1 Developer-facing content in the main navigation

- "Plan" opens the *Dual-harness plan*, an implementation specification with contract IDs and file manifests.
- "Methodology" opens a page titled *Sensai reference*, naming the internal engine.
- "Evaluations" lists automated evaluation cases, which are engineering verification, not research.
- "Workflow API" asks for a bearer credential and offers "Fixture commands" with JSON editors.
- The studio's first screen is a credential form ("Project ID", "Bearer credential").

### 3.2 Duplicated navigation

- Evidence checks is reachable from the Library group and the project tool list (filtered out of the sidebar but present in search).
- The project map is linked from the sidebar project card, the top-bar icon and the overview mini map.
- "Research" in Library and "Explore the workflow" both open `#G01`.
- The overview "Up next" card, the sidebar "Up next" link and the top-bar "Next" pill all point to the same step.

### 3.3 Dead ends

- Unknown hashes silently render the G01 phase guide with no notice.
- The studio and Workflow API are unusable without a server and credential, and say so only after a failed connect.
- The Live UX step links to reference text because live capture is out of scope. This is correct but is not labelled as reference.
- Recent drafts link to the draft builder, not to the saved draft.
- Nothing shows research API capabilities (surveys, participants, consent) even as unavailable.

## 4. Prioritised usability gaps

| # | Gap | Severity | Phase |
| --- | --- | --- | --- |
| U1 | Navigation is organised by implementation tool (intake, snapshot, graph, drafts) instead of by user goal | High | 1 |
| U2 | Developer reference sits beside research work with equal weight | High | 1 |
| U3 | Serious axe findings on every route: `--muted` on `--rail` captions and visible-label/accessible-name mismatches | High | 1 |
| U4 | The studio starts with a credential form and offers no path forward without a server | High | 2 |
| U5 | The browser intake and the studio do not share context, so users re-enter facts | High | 2 |
| U6 | Polling stops permanently on the first error. There is no reconnection or offline state | Medium | 3 |
| U7 | Studio styles use about 20 legacy indigo hex values (design drift D1, D2, D4, D8) | Medium | 1 |
| U8 | Saved drafts are only viewable as raw text in a disclosure. There is no search, comparison or provenance view | Medium | 4 |
| U9 | Consent and participant handling are invisible | Medium | 4 |
| U10 | No view connects a finding to a product decision and an outcome | Medium | 5 |
| U11 | Unknown routes fall back silently | Low | 1 |
| U12 | Phone: methodology and plan scroll regions are not keyboard focusable | Low | 1 |

## 5. Capability map

Every legacy destination keeps a working URL. Legacy hashes redirect with `history.replaceState`, so bookmarks and the back button keep working. Nothing is removed in phases 1–5. Removal happens in phase 6 only after verification.

| Legacy hash | Future area | Future destination |
| --- | --- | --- |
| `#overview` | Home | `#home` |
| `#studio[/stage]` | Studio | `#studio[/stage]` (progressive intake first, documentation stages after connection) |
| `#project/intake` | Research | `#research/intake` |
| `#project/repository` | Research | `#research/repository` |
| `#project/drafts[/kind]` | Research | `#research/drafts[/kind]` |
| `#map` | Research | `#research/map` |
| `#project/graph` | Insights | `#insights/graph` |
| `#project/validate` | Insights | `#insights/checks` |
| `#project/propagate` | Product impact | `#impact/propagate` |
| `#G01`–`#G05` | Library | `#library/G01`–`#library/G05` |
| `#methodology[/section]` | Library | `#library/methodology[/section]` |
| `#plan[/section[/contract]]` | Library | `#library/plan[/section[/contract]]` (labelled engineering reference) |
| `#evaluations[/suite]` | Library | `#library/evaluations[/suite]` (labelled engineering reference) |
| `#runtime[/section]` | Settings | `#settings/workflow[/section]` |
| — | Settings | `#settings/integrations`: research API capabilities, shown as not connected |
| — | Insights | `#insights`: findings overview (phase 5) |
| — | Product impact | `#impact`: decisions, changes and outcomes (phase 5) |
| unknown | Home | Not-found notice with a link home and to search |

### Lifecycle mapping (user-facing, phase 2)

| Lifecycle step | Browser project stages | Studio stages | Gate |
| --- | --- | --- | --- |
| Understand | Frame the study, Pin the codebase, Map the journey | Ideation | G01 |
| Discover | Survey guide | Discovery | G02 |
| Validate | PMF experiment, Usability protocol | PMF, POC, Usability | G03, G04 |
| Improve | Decision memo, Delivery issue | — | G04 |
| Learn | Live UX | Deployment | G05 |

## 6. Decisions

| # | Decision | Reason |
| --- | --- | --- |
| P0-1 | Adopt the brief's cool grey neutrals (`#E5E9E8` rail) and keep the existing lagoon teal accent, which already reads as restrained turquoise. Update `docs/design.md` and `tokens.css` together | The design guide and the brief disagree. The brief is the newer decision. Teal already passes AA on every surface |
| P0-2 | Hash routing stays. A pure route resolver in `src/routes.ts` maps legacy hashes to new ones | Preserves deep links without a router dependency |
| P0-3 | Browser drafts and authoritative records stay separate. Project switching lists the browser draft and, when connected, the authoritative project. No migration between them | `AGENTS.md`: no migration contract exists |
| P0-4 | Research API capabilities are shown as "not connected" in Settings. No client is added while `api/` is being refactored | Do not fabricate capabilities. Do not depend on uncommitted work |
| P0-5 | The redesign touches only `src/`, `tests/` and `docs/`. The uncommitted `api/` and `server/` work in the working tree is left untouched and uncommitted | That work belongs to ADR 0004 and has its own owner |
| P0-6 | Outcome states with no data source (approved, in progress, implemented, measured) are displayed as "Not recorded" with the reason | Never invent progress |

## 7. Unknowns and backend gaps

- **No outcome data.** Nothing records whether an engineering change shipped or was measured. Phase 5 must mark these links as unsupported.
- **No participant data in the browser.** Consent can be described but not shown per participant until the research API has a browser client and credentials flow.
- **Live model generation is unverified.** No provider is bundled. The studio runs with deterministic templates.
- **Single browser project.** Switching between multiple draft projects needs a storage migration contract.
- **Credentials are typed by hand.** There is no sign-in flow. Session tokens are held in memory only.

## 8. Migration plan

1. **Phase 1.** Introduce `src/routes.ts` with legacy redirects and unit tests for every row of section 5. Rebuild the sidebar as Home, Studio, Research, Insights, Product impact, then Library and Settings. Unified search covers destinations, stages, drafts and phases. Fix U3, U7, U11 and U12. Existing views render unchanged inside their new areas.
2. **Phase 2.** Studio landing becomes a progressive intake that reuses browser context, with connection to the documentation stages as an optional second step.
3. **Phase 3.** A shared lifecycle state component and reconnection handling.
4. **Phase 4.** A Research area organised by purpose, an artifact library and inspector, and consent and provenance notes.
5. **Phase 5.** Insights and Product impact with an explicit trace chain.
6. **Phase 6.** End-to-end journeys, comparison with this baseline, and removal of superseded UI.

## 9. Acceptance gate

- No functionality is removed in this phase. Only an audit spec and documentation were added.
- Unknowns and backend gaps are documented in sections 2.2 and 7.
- **Result: PASS.** Phase 1 may start.
