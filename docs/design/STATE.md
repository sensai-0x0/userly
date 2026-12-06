---
id: USERLY-REDESIGN-STATE
title: Redesign state and future work
updated: 2026-12-07
plan: docs/design/userly-unified/README.md
branch: feat/redesign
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
| U5 Living artifacts and research operations | Next | — | — |
| U6 Intelligence map | Not started | — | — |
| U7 Insights and engineering feedback loop | Not started | — | — |
| U8 Evaluate and release | Not started | — | — |

## Current state (after U4)

**Navigation.** Four work areas (Home, Studio, Knowledge, Product impact) and two support areas (Library, Settings). Every legacy hash redirects in place, unknown hashes show *Page not found*, and the project switcher and search are present in every view at every width.

**Studio.** The workspace is the study brief. It leads with the objective (the decision), then the one next action with at most three decision-critical questions, then *What Userly knows*: known facts plus the unknowns that matter now, with the rest behind one toggle. Selecting a fact opens an inspector that says why it matters, which steps use it and where it came from, and lets you edit it in place. Hypotheses appear as *Assumptions to test*, marked *Untested*. Guidance is deterministic and comes from the stage dependencies. Opening or editing the Studio never calls a service or a model (tested). Framing, codebase and drafts remain as tabs for the full forms.

**Lifecycle and state.** Browser steps use the studio's state vocabulary through `src/research/step-state.ts`: *Ready when you are*, *Waiting on earlier steps*, *Later* and *Finished*. Each lifecycle step in the Studio expands in place to show every step's state, the prerequisites with links to settle them, what it produces (drafts say "a plan, not evidence"), and the action, which is never repeated when the focus card already offers it. Browser steps are saved synchronously, so ACTIVE and ERROR belong to operations in flight: the snapshot capture and the documentation stages.

**Recovery.** The documentation stages no longer stop polling for good on the first failure. They back off from 1 s to 30 s, retry at once when the device comes back online, and say so: "Lost contact with the workflow service. Saved work is safe. Userly will try again in about N seconds", with *Try now*. It is a status, not an alert.

**Motion.** Motion marks real changes only: a lifecycle panel unfolds from its row, a fact that becomes known settles in once, and the inspector slides in beside the brief. The looping pulse is gone. Reduced motion removes the movement and keeps every interaction (tested).

**Workflow service connection.** One connect form, used by Settings and by the documentation stages. The study has one name, *Study ID*, prefilled from the brief. Documentation stages without a session explain what they need and keep the form behind *Connect with a credential*, so the research path never starts on a credential form.

**Knowledge.** Intelligence map (the former project map, renamed only), evidence graph, evidence checks, and research activities grouped by purpose and marked *Not connected*.

**Product impact.** Change propagation only.

**Library and Settings.** Library holds research methods and phase guides. Settings holds the workflow service, research integrations, and a collapsed developer reference (engineering plan, evaluations, research engine notes).

**Visual language.** Complementary grey (`#E7EBEA` canvas, `#DDE3E1` sidebar, `#F9FAF9` artifacts) with the `#0F5A58` dark turquoise accent. A seven-step type scale, three weights, and radius and layer tokens are enforced by `tests/design-tokens.test.ts`, which fails on any raw colour, size, weight, radius or layer outside `tokens.css`. Badges are neutral, so turquoise means only "primary", "current" or "link". Every page has one heading pattern (title plus a one-line description), and secondary tabs are underlined so they never compete with the area tabs. Persistent chrome moves in without fading text. `docs/design.md` describes the unified tokens, shell and routes, and records drift D1–D5, D8 and D9 as resolved.

**Verification at U2.** 85 unit tests, typecheck and build passed. The browser suite passed 18 of 18. The U2 capture covered 48 route and viewport pairs with no serious axe findings and no overflow at 390px (`userly-redesign/evidence/u2/`).

**Verification at U4.** 95 unit tests (including `step-state.test.ts` and the backoff schedule), typecheck and build passed. The browser suite passed 22 of 22, including recovery from aborted workspace reads against the stage API, lifecycle expansion and a reduced-motion run. Walked in the running app at 1280px and 390px. Toasts no longer repeat the next step on pages that already lead with it.

**Verification at U3.** 89 unit tests (including `study-brief.test.ts`), typecheck and build passed. The browser suite passed 19 of 19, including `studio-workspace.spec.ts`, which frames a study from the brief, checks focus moves to the inspector, finds no axe violations and confirms no service calls. The Studio was walked at 1280px and 390px on `localhost:5173`; on phones, selecting a fact now scrolls the inspector into view.

## Known gaps (cannot be built honestly yet)

| Gap | Why | Owner |
| --- | --- | --- |
| Research activities cannot run | The research service (`api/`) has no browser client, and it is being refactored under ADR 0004 in another session | Research API |
| No outcome data | Nothing records whether a change shipped or was measured, so outcome states will show *Not recorded* | Backend |
| One browser project | Switching between several draft projects needs a storage migration contract | Workflow contracts |
| No conversational collaborator outside documentation stages | The Studio brief asks deterministic questions. A model-backed conversation needs an approved provider; it is not simulated | Approval needed |
| No live model | No provider is bundled; documentation stages run on deterministic templates | Approval needed for `@anthropic-ai/sdk` |
| Research intake is still one long form | The Studio brief is now the main path; the full form remains under Research intake for survey sizing and methods | Kept by design |
| Credential entry by hand | There is no sign-in flow; session tokens are held in memory | Backend |

## Future work

1. **U5.** Drafts become readable, versioned artifacts with provenance and glance, explore, inspect and technical levels.
2. **U6.** The intelligence map reveals gaps, contradictions and changes, with a non-graph alternative.
3. **U7.** Trace a finding through evidence, decision and outcome. Close the Learn → Frame loop.
4. **U8.** End-to-end journeys for founder, researcher and engineer; baseline versus final comparison; release notes.
