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
| A3 Agent interview: conversation and canvas | Done | see git log | [agent interview](agent-interview/README.md) |
| A4 Agent interview: voice | Done | see git log | [agent interview](agent-interview/README.md) |
| A6 Agent interview: connect tools | Done (capture map, no live calls) | see git log | [agent interview](agent-interview/README.md) |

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
