---
id: USERLY-REDESIGN-STATE
title: Redesign state and future work
updated: 2026-12-08
plan: docs/design/userly-unified/README.md
branch: feat/redesign-frontend (moved off feat/llm at the owner's request)
---

# Redesign state and future work

Updated at the end of every phase of the [unified plan](userly-unified/README.md). Each entry records what is true in the running application now, how it was verified, and what remains. Captured evidence exists for U0–U2 in [`userly-redesign/evidence/`](userly-redesign/evidence/). From U3 onward, phases are verified by the test suites and by inspecting the running application, without committed captures.

## Phase status

| Phase | Status | Commit | Record |
| --- | --- | --- | --- |
| U0 Audit, stabilise and baseline | Done | `8233d58` | [audit](userly-redesign/audit.md) |
| U1 Application shell and navigation | Done | `ae3097b` | [u1-shell](userly-unified/u1-shell.md) |
| U2 Visual and interaction language | Done | `cbb5bd6` | [design guide](../design.md) §3, §4 |
| U3 Intelligent Studio and intake | Done | `bd3f979` | this file |
| U4 Lifecycle and motion | Done | `77f6f5e` | this file |
| U5 Living artifacts and research operations | Done | `e715a76` | this file |
| U6 Intelligence map | Done | `27577a6` | this file |
| U7 Insights and engineering feedback loop | Done | `5154dd9` | this file |
| U8 Evaluate and release | Done | see git log | [release notes](userly-unified/release-notes.md) |
| v1.1 FE-00 Independent experience improvements | Done | see git log | [fe-phase-00](../../plans/design-2.0/frontend/fe-phase-00.md) |
| v1.1 FE-01 Contract-driven trace and fixtures | Done | see git log | [fe-phase-01](../../plans/design-2.0/frontend/fe-phase-01.md) |
| v1.1 FE-02 Live core trace and artifacts | Done | see git log | [fe-phase-02](../../plans/design-2.0/frontend/fe-phase-02.md) |
| v1.1 FE-03 Contextual AI and living artifacts | Done | see git log | [fe-phase-03](../../plans/design-2.0/frontend/fe-phase-03.md) |
| v1.1 FE-04 Change propagation experience | Done | see git log | [fe-phase-04](../../plans/design-2.0/frontend/fe-phase-04.md) |
| v1.1 FE-05 Delivery and outcome experience | Done | see git log | [fe-phase-05](../../plans/design-2.0/frontend/fe-phase-05.md) |
| v1.1 FE-06 Motion and interaction refinement | Done | see git log | [fe-phase-06](../../plans/design-2.0/frontend/fe-phase-06.md) |
| v1.1 FE-07 Optional advanced experience | Evaluated: 2 built, rest deferred | see git log | [fe-phase-07](../../plans/design-2.0/frontend/fe-phase-07.md) |
| A3 Agent interview: conversation and canvas | Done | see git log | [agent interview](agent-interview/README.md) |
| A4 Agent interview: voice | Done | see git log | [agent interview](agent-interview/README.md) |
| A6 Agent interview: connect tools | Done (capture map, no live calls) | see git log | [agent interview](agent-interview/README.md) |

## v1.1 Product Impact frontend (design 2.0)

**After FE-00.** The Product impact trace leads with the one link that can move next. It is marked *Up next* and carries the page's only primary action (*Frame product intent* on an empty study). Pending links after it fold to one line showing their status, and they open in place through a button with `aria-expanded`. Recorded links (supported, proposed) stay open, and so does an unsupported link before the next step, because it explains what nothing can rest on yet. The heading line says *Start by establishing what your product needs to achieve* until intent is framed. Engineering delivery says what is not connected once, in a shared note, instead of on every stage. The rules live in `src/research/trace-view.ts` (`tests/trace-view.test.ts`), and `trace.ts` still decides every status. No new backend assumption: the view still reads the browser study. Live `impact-1` integration is FE-01 and FE-02.

**After FE-01.** Below the browser trace, Product impact has a *Recorded trace* section for the `impact-1` contract (`src/components/impact/`). Each step shows one headline (*Finished*, *Blocked*, *Out of date*, *Waiting for review*, *In progress*, *Ready to start*). It also lists the six dimensions with their reasons, what the step builds on, *Why it cannot move yet*, and each action with why it is unavailable. Connectors are solid only along real, finished and current dependencies. `#impact/trace/<step>` opens and focuses that step. Without a service, the section says what it needs and links to the workflow service settings. Test builds, and dev builds with `VITE_USERLY_IMPACT_FIXTURES=true`, can preview the seven validated fixtures. Production ships none.

**After FE-02.** With a workflow session, the recorded trace is the connected project's (`LiveRecordedTrace`). It shows the service source and revision and has *Refresh*. Requests are abortable and keyed by connection, so a stale response never renders. Artifact IDs open the existing lineage view at `#settings/workflow/artifacts/<id>`, and each step can load what its artifacts use and feed. The fixture preview is hidden while connected.

**After FE-03.** Each recorded step has *Ask about this step*: explain, challenge or *what can I do next?*. Compare and refine are listed as not available, with the reason. *What is sent* shows the scope and what is never sent. The request moves through *Not asked*, *Asking*, *Answered* or a plain failure, and *Cancel* returns it to not asked. Answers say they are untrusted and unsaved, label each point (observation, inference, hypothesis, unknown) and link citations to steps or artifacts. *Recorded activity* lists committed events by step. Operators and research projects see why they cannot ask.

**After FE-04.** The recorded trace distinguishes three things:
- *Would be affected*: a per-artifact preview of what a change reaches, with the governance it needs.
- *Out of date*: work the service marked stale. A note says earlier versions are kept.
- *Cannot be assessed*: unresolved inputs or loops.

Pointing at or focusing a step highlights the steps it builds on and feeds, and each step also states both in text. *What changed in this revision?* lists changed fields against the kept earlier version, without values.

**After FE-05.** Delivery lives in one place per trace. In the browser trace, its stages fold into Engineering change. In the recorded trace, the Delivery step lists recorded handoffs, builds and deployments, and says no tracker is connected. Measured outcome shows the reviewed target with its baseline, values as recorded, *Association, not cause*, and *What limits this reading*. A missed target links to *Plan what to revisit*. Fixture authors can record a value by hand through a validated form. There are no charts, percentages or trends.

**After FE-06.** Motion marks real changes only. After a refresh or a fixture switch, a step whose recorded state or artifacts changed settles in once. Nothing moves on first load. View Transitions are used when the browser supports them and reduced motion is off. Duration tokens (`--motion-quick`, `--motion-base`, `--motion-settle`) cover all new motion. The previous trace stays visible while the next one loads, and focus moves to the outcome reading after a measurement is recorded.

**After FE-07.** Two optional features the service already supports were added. *Open every step* is a saved view remembered in this browser only. *Recorded activity* is now a dated timeline that pages through the whole journal. The knowledge graph for the trace, conversation branching, background work, proactive recommendations, outcome charts and shared-element transitions are deferred, each with its blocker recorded in `fe-phase-07.md`.

**Verification at FE-07.** 380 unit tests and both typechecks passed. The browser suite passed 51 with 1 opt-in skip, including the saved view across a reload and a 12-entry timeline. `api/` passed 92. The main bundle is unchanged at 376 kB.

**Future work after v1.1 frontend.**
- Route impact intelligence through the model gateway (ADR 0006) so a configured model can answer. Today answers are deterministic.
- Graph-scale relationship exploration (BE-L02).
- Analytics-backed outcomes, and charts once there is enough data (BE-L05).
- Push streaming for long tasks (BE-L07).

**Verification at FE-06.** 378 unit tests and both typechecks passed. The browser suite passed 49 with 1 opt-in skip, including `impact-motion.spec.ts` (change marking, reduced motion, 390px with no overflow, render under one second). The main bundle is unchanged at 376 kB.

**Verification at FE-05.** 375 unit tests and both typechecks passed. The browser suite passed 45 with 1 opt-in skip. The outcome journey reviews an experiment, records a value and reads it back as association.

**Verification at FE-04.** 371 unit tests and both typechecks passed. The browser suite passed 44 with 1 opt-in skip. The change-propagation journey previews impact, records a revision, then shows invalidation and value-free changes, and passes axe.

**Verification at FE-03.** 368 unit tests and both typechecks passed. The browser suite passed 43 with 1 opt-in skip, including the ask flow with cancel, an interrupted request with retry, and axe.

**Verification at FE-02.** 363 unit tests and both typechecks passed. The browser suite passed 42 with 1 opt-in skip, including `impact-live.spec.ts`: a fixture project is written through the gate, read back, refreshed to revision 2 and opened in the lineage view, with axe.

**Verification at FE-01.** 363 unit tests and both typechecks passed. The browser suite passed 41 with 1 opt-in skip, including `impact-recorded.spec.ts` (fixtures, blockers, deep-link focus and axe). The production build was checked for fixture chunks, and there were none.

**Verification at FE-00.** 359 unit tests and both typechecks passed. The browser suite passed 39 with 1 opt-in skip, including the extended `product-impact.spec.ts`: Up next, a single primary action, compact rows opened by click and by keyboard, the shared delivery note, and axe. The running app was inspected at 1280px and 390px. No captures were committed.

## Current state (after U8: release candidate)

**Navigation.** Four work areas (Home, Studio, Knowledge, Product impact) and two support areas (Library, Settings). Every legacy hash redirects in place, unknown hashes show *Page not found*, and the project switcher and search are present in every view at every width.

**Studio.** The workspace is the study brief. It leads with the objective (the decision), then the one next action with at most three decision-critical questions, then *What Userly knows*: known facts plus the unknowns that matter now, with the rest behind one toggle. Selecting a fact opens an inspector that says why it matters, which steps use it and where it came from, and lets you edit it in place. Hypotheses appear as *Assumptions to test*, marked *Untested*. Guidance is deterministic and comes from the stage dependencies. Opening or editing the Studio never calls a service or a model (tested). Framing, codebase and drafts remain as tabs for the full forms.

**Research artifacts.** Research drafts are now an artifact library (`src/research/artifacts.ts`, `ArtifactsView`). Each artifact lists its versions newest first and never overwrites one. Because every version stores the exact inputs it was made from, Userly names which inputs changed since (for example "Changed since the last version: Decision") instead of only saying "stale". One artifact opens at four depths: *Glance* (what it is, inputs, evidence, review, consent, the activity that would run it, and gate), *Explore* (built-from inputs, the plan marked *Interpretation*, and evidence and open decisions in a separate panel), *Inspect* (version timeline with pinned code and changed inputs) and *Technical* (IDs, input key and Markdown source). Artifacts are searchable by title, purpose and content. Consent is shown wherever participants would be involved. Integration details appear only on the artifact they affect, behind a disclosure.

**Lifecycle and state.** Browser steps use the studio's state vocabulary through `src/research/step-state.ts`: *Ready when you are*, *Waiting on earlier steps*, *Later* and *Finished*. Each lifecycle step in the Studio expands in place to show every step's state, the prerequisites with links to settle them, what it produces (drafts say "a plan, not evidence"), and the action, which is never repeated when the focus card already offers it. Browser steps are saved synchronously, so ACTIVE and ERROR belong to operations in flight: the snapshot capture and the documentation stages.

**Recovery.** The documentation stages no longer stop polling for good on the first failure. They back off from 1 s to 30 s, retry at once when the device comes back online, and say so: "Lost contact with the workflow service. Saved work is safe. Userly will try again in about N seconds", with *Try now*. It is a status, not an alert.

**Motion.** Motion marks real changes only: a lifecycle panel unfolds from its row, a fact that becomes known settles in once, and the inspector slides in beside the brief. The looping pulse is gone. Reduced motion removes the movement and keeps every interaction (tested).

**Workflow service connection.** One connect form, used by Settings and by the documentation stages. The study has one name, *Study ID*, prefilled from the brief. Documentation stages without a session explain what they need and keep the form behind *Connect with a credential*, so the research path never starts on a credential form.

**Knowledge.** The intelligence map (`src/research/intelligence.ts`, `MapInsights.tsx`) explains the study as well as drawing it. Focusing or pointing at a step shows what it needs and how many steps would need review if it changed. A *Map* / *Outline* switch offers a non-graph alternative with the same relationships ("Needs …", "Feeds …"). Below the map: *Gaps* (unknowns that hold up steps, most blocking first), *Contradictions* (artifacts drafted before an input changed, and a journey file missing from the pinned code), *Assumptions and evidence* side by side (assumptions are marked *Untested* and never count as evidence), and *What changed*, built only from timestamps the study records. Evidence graph, evidence checks and research activities by purpose sit beside it.

**Product impact.** The default view (`#impact`, `src/research/trace.ts`, `ImpactTrace`) follows one decision through product intent, assumptions, research plan, evidence, product decision, engineering change, where it lands in code, and measured outcome. Each link carries a status in text and shape: *Supported* (saved inputs), *Proposed, not evidence* (drafts), *Not there yet*, *Unsupported: no source* (evidence, because no research service is connected) and *Not recorded* (outcomes). Engineering delivery shows proposed, approved, in progress, implemented and measured as separate stages. Only *Proposed* can be reached from the browser, and the rest say which missing system would record them. The outcome link says that a metric change shows association, and only a controlled comparison shows cause. *Close the loop* sends new learning back into research through change propagation (now the second tab) and the brief, keeping earlier versions.

**Library and Settings.** Library holds research methods and phase guides. Settings holds the workflow service, research integrations, and a collapsed developer reference (engineering plan, evaluations, research engine notes).

**Visual language.** Complementary grey (`#DFE4E3` canvas, `#D5DCDA` sidebar, `#F9FAF9` artifacts) with the `#0F5A58` dark turquoise accent and one warm sand paper tone (`#D9CFBC`). A seven-step type scale, three weights, and radius and layer tokens are enforced by `tests/design-tokens.test.ts`, which fails on any raw colour, size, weight, radius or layer outside `tokens.css`. Badges are neutral, so turquoise means only "primary", "current" or "link". Every page has one heading pattern (title plus a one-line description), and secondary tabs are underlined so they never compete with the area tabs. Persistent chrome moves in without fading text. System, Light and Dark themes override the same tokens under `[data-theme]`, and the choice is remembered under `userly.theme.v1`. `docs/design.md` describes the unified tokens, shell and routes, and records drift D1–D9 as resolved.

**Verification at U2.** 85 unit tests, typecheck and build passed. The browser suite passed 18 of 18. The U2 capture covered 48 route and viewport pairs with no serious axe findings and no overflow at 390px (`userly-redesign/evidence/u2/`).

**Verification at U8.** 107 unit tests, typecheck and build passed. The browser suite passed 29 of 29 (the opt-in audit capture is skipped), including release journeys for founder (keyboard), researcher, engineer (credentials never stored) and phone width, repeated four times without a failure. Route and panel motion became transform-only after axe caught text mid-fade. A duplicate zod copy from the engine package was deduplicated in Vite, bringing the main bundle from 463 kB back to 373 kB against a 353 kB baseline. Dead rules for the old welcome lanes and sidebar hint were removed. See the [release notes](userly-unified/release-notes.md).

**Verification at U7.** 107 unit tests (including `trace.test.ts`), typecheck and build passed. The browser suite passed 25 of 25, including `product-impact.spec.ts` (trace statuses, delivery stages, the loop back to change propagation, and axe). Walked in the running app with a framed study, pinned code, a survey guide, a decision memo and a delivery issue.

**Verification at U6.** 104 unit tests (including `intelligence.test.ts`), typecheck and build passed. The browser suite passed 24 of 24, including `intelligence-map.spec.ts` (impact, gaps, contradictions, outline and axe). Walking the running app found a real defect: blurring a focused step resized the impact panel and moved the view switch between mouse-down and mouse-up, so clicks were lost. The toolbar is now top-aligned with a stable panel height.

**Verification at U5.** 99 unit tests (including `artifacts.test.ts`), typecheck and build passed. The browser suite passed 23 of 23, including version history and changed-input tracing in `workspace.spec.ts` and an axe-clean artifacts run in `studio-workspace.spec.ts`. Walked all four depths in the running app.

**Verification at U4.** 95 unit tests (including `step-state.test.ts` and the backoff schedule), typecheck and build passed. The browser suite passed 22 of 22, including recovery from aborted workspace reads against the stage API, lifecycle expansion and a reduced-motion run. Walked in the running app at 1280px and 390px. Toasts no longer repeat the next step on pages that already lead with it.

**Verification at U3.** 89 unit tests (including `study-brief.test.ts`), typecheck and build passed. The browser suite passed 19 of 19, including `studio-workspace.spec.ts`, which frames a study from the brief, checks focus moves to the inspector, finds no axe violations and confirms no service calls. The Studio was walked at 1280px and 390px on `localhost:5173`; on phones, selecting a fact now scrolls the inspector into view.

## Agent interview (A3, `feat/2.0-agent-interview`)

**Conversation.** `#studio/interview[/<stage>]` is a new Studio tab. Home's primary action is *Start a new project*, which opens it. Without a session, it offers the connect form with *Create a synthetic fixture* preselected. A phase rail shows all six phases, each with a settled meter. The conversation (typed answers, tappable suggestions, *Suggest for me* and *Skip*) sits on the left. The phase brief fills in live on the right, built from the stage document's sections. Each key appears once, *Assumed* and *from <phase>* are marked, and a fact settles in once when it is written. A phase with no turns opens with the interviewer's first question.

**Backflow.** When a later phase changes an earlier phase's settled answer, the turn says it is *flagged* for that phase. The key reads *update pending* in both briefs. The earlier phase glows amber on the rail. The first time, the rail and the proposal card also show *↖ updated*, until that phase is opened. After that the phase only glows. *Accept update* or *Keep current* resolves the update, and a calm dot remains. The glow arrives once and then holds still. Turn and tag motion is transform-only, so text never drops below AA while it animates (axe caught this during the build).

**Verification.** 155 unit tests (including `interview-ui.test.ts`), typecheck and build passed. The browser suite passed 31, including `interview.spec.ts` (new project → answer → suggestion → brain dump → PMF change → arrow once → glow → accept → dot, axe-clean, plus a phone-width run without horizontal scrolling). The running app was inspected at 1360px and 390px.

## Known gaps (cannot be built honestly yet)

| Gap | Why | Owner |
| --- | --- | --- |
| Research activities cannot run | The research service (`api/`) has no browser client, and it is being refactored under ADR 0004 in another session | Research API |
| No outcome data | Nothing records approval, delivery or measurement, so Product impact shows those stages as *Not recorded* with the missing system named | Backend (workflow review, delivery tracker, analytics) |
| One browser project | Switching between several draft projects needs a storage migration contract | Workflow contracts |
| Artifacts cannot be edited line by line | Drafts are generated deterministically from the brief, and their input key is their provenance. Editing the inputs creates a new version, which keeps the trace honest | By design |
| No conversational collaborator outside documentation stages | Resolved by the agent interview (A1–A3). It uses Claude when credentials are set and the scripted interviewer otherwise, and says which | Done |
| No live model | No provider is bundled; documentation stages run on deterministic templates | Approval needed for `@anthropic-ai/sdk` |
| Research intake is still one long form | The Studio brief is now the main path; the full form remains under Research intake for survey sizing and methods | Kept by design |
| Credential entry by hand | There is no sign-in flow; session tokens are held in memory | Backend |

## Future work

The redesign plan is complete. Next work depends on capabilities outside the frontend:

1. A browser client for the research service, so activities can run and evidence can replace the *Unsupported* link in the trace.
2. Review, delivery and analytics records, so approval, delivery and measurement stop being *Not recorded*.
3. A storage migration contract for several browser projects and a multi-project Home.
4. An approved model provider, if the Studio is to hold a model-backed conversation alongside its deterministic guidance.

## Agent interview voice (A4)

A microphone button sits beside *Send*. With on-device speech, words appear in the answer box as they are heard. Pressing stop leaves them there to review, and sending records a `voice` turn marked *Spoken*. Without on-device speech, a recording is transcribed by the workflow service when Deepgram is configured. With neither, the button is not shown. Listening is shown by a filled, ringed button and a status line. Nothing pulses. Verified by 161 unit tests and 33 browser tests, which use a deterministic fake recognizer. No real microphone or Deepgram call was used.

## Agent interview: connect tools (A6)

*Connect tools* is the last stop on the phase rail. Its cards (GitHub, Linear, Notion, Figma, Typeform, Maze, Dovetail and Slack) say what connecting would bring in and what could be drafted, with an expandable preview built from the interview. Research tools carry the participant-data consent note, missing answers link to their phase, and everything reads *Not connected*. The cards use tokens only and the page is axe-clean, with no horizontal overflow at 390px. Verified by 165 unit tests and 35 browser tests. Inspected at 1360px.
