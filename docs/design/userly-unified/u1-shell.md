---
id: USERLY-UNIFIED-U1
title: U1 application shell and navigation
status: accepted
updated: 2026-12-07
---

# U1: application shell and navigation

## What changed

- **Four work areas.** Home, Studio, Knowledge and Product impact, then Library and Settings below a divider. Studio holds framing (intake), the codebase snapshot, research drafts and the documentation stages. Knowledge holds the intelligence map, evidence graph, evidence checks and research activities.
- **Routing.** `src/routes.ts` resolves every hash. Legacy hashes from before the redesign, and the interim hashes from the first pass of this phase, are replaced in place with `history.replaceState`, so bookmarks and the back button keep working. Unknown hashes show *Page not found* instead of silently opening the G01 guide.
- **Persistent project switcher.** It sits outside the collapsible menu, so it stays visible on phones. It lists the browser draft and the authoritative workflow project separately and never merges them.
- **Unified search.** ⌘ K or Ctrl K searches pages, project steps, saved drafts, studio documentation stages and phase guides. Each result names its kind.
- **Developer material moved out of the way.** The engineering plan and evaluations sit under Settings › Developer reference, collapsed by default. Credentials appear only in Settings › Workflow service and in the documentation stages, never on the path to starting research.
- **Studio workspace.** The study as one lifecycle (Frame, Discover, Validate, Test, Build, Learn) with one next action. Lane names on the map and the home mini map use the same words.
- **Research activities.** Surveys, interviews, in-product surveys, usability sessions, participants and synthesis are grouped by the question they answer. Each is marked *Not connected*, because the research service has no browser client yet.

## Defects found in the running app and fixed

| Defect | Fix |
| --- | --- |
| Escape in the search field only cleared the text, so the dialog stayed open and blocked the page | The field closes the dialog on the first Escape |
| The next step appeared three times at once (sidebar card, top-bar pill, page card) | The sidebar card shows only the project and progress. The top-bar pill is hidden where the page already leads with the next step |
| Six identical "Documentation" links in the lifecycle list | One *Documentation stages* disclosure |
| Map tracing faded other nodes to 45% opacity, dropping text below AA. This was the source of the intermittent `color-contrast` findings in the baseline | Tracing now removes the frame of other nodes and keeps their text at full contrast |
| Phase links and map nodes had accessible names that did not contain their visible text (`label-content-name-mismatch`) | Names are built from the visible text |
| Methodology and plan scroll regions were not keyboard focusable on phones | Each is a focusable, labelled region |
| Phones hid the project behind the menu, and area tabs wrapped onto two rows | The switcher is persistent and tabs scroll in one row |
| No favicon (404 on every load) | Inline SVG brand mark |
| Duplicate `#G01` keys in search (review §5.1) | Search entries are keyed by destination and label, and duplicates are removed (unit tested) |
| A failed lazy chunk left a blank page (review §5.2) | Every view sits in an error boundary that says saved work is safe and offers a reload |
| "Methodology" opened a page titled *Sensai reference* with engine architecture tabs (review §2.3, §2.4) | The Library shows *Research methods* only. Architecture, memory model and the validation decision record moved to Settings › Developer reference › *Research engine notes*, and old links redirect there |
| "Plan" opened *Dual-harness plan* | Titled *Engineering plan*, matching its Settings entry |
| G01–G04 tagged "POC" on the phase guide (review §5.4) | Only *Post-POC* is shown, on G05 |
| The phase model appeared on Home twice, as lane dots and G-cards (review §2.2) | Home shows the one lifecycle, Frame to Learn, with the question each step answers |
| The switcher had three names: "Find a workflow", "Switch workflow", "Search workflows…" (review §2.2) | One name: *Search*, with "Search Userly" as the field label |
| Change propagation fields sat flush against the card edge | A spacing reset was removed so the card padding applies |

## Review items deferred, with the phase that owns them

| Item | Phase |
| --- | --- |
| Type scale (7 steps), three weights, radius tokens, Stylelint enforcement | U2 |
| One `PageHeader`, `Status`, `Tabs`, `EmptyState` component on every page; neutral badges | U2 |
| Credential form inside the documentation stages; "Project ID" versus "Project slug" | U3 |
| Learn → Frame loop and iteration history | U7 |
| Multi-project Home | Gap: the browser holds one draft project and no migration contract exists |
| Both Test and Build lanes carry gate G04 (review §5.3) | Kept. Both are governed by G04, which is a contract. The lifecycle names now differ, and the gate is secondary metadata |

## Acceptance gate

- Every legacy destination resolves (`tests/routes.test.ts`, 28 rows, including the empty hash) and is captured in `evidence/u1/`.
- A new user goes Home → *Start research* → intake without meeting a credential or developer page (`project-flow.spec.ts`).
- Search, switcher, keyboard and mobile navigation are covered in the browser suite.
