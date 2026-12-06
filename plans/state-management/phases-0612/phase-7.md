---
id: SM-P7
title: Workspace UX and accessibility
stage: implementation
wave: B→E
source_sections: [§4, §11, §12, §16]
depends_on: [SM-P1]
parallel_with: [SM-P2, SM-P3]
status: complete
keywords: [react, lifecycle-nav, artifact-workspace, collaborator, inspector, activity, wcag, live-region, reduced-motion]
evals: [EV-SM-03, EV-SM-21]
---

# Phase 7: Workspace UX and accessibility

## Goal

Make the research artifact the primary object in the interface, with the AI as its collaborator. This phase builds the UI against phase 1's contracts using fixtures first, so it does not wait for the backend. The UI is wired to live state in phase 4 and finished after phase 6.

## Entry criteria

- The phase 1 contracts are frozen. The UI needs nothing else to start.

## Tasks

### 7.1 Components and state handling (`src/components/workspace/`)

Build these as small components, keeping each file under 300 lines:

- `LifecycleNav`: six stages showing execution state and readiness badges for available, incomplete, blocked, stale and completed. Navigating never starts a run.
- `ArtifactWorkspace`: read, edit, review, regenerate a section, save and export. Focus and caret stay in place when asynchronous updates arrive.
- `CollaboratorPanel`: shows the current role, objective, expected output and contextual actions. It is not a free-form chatbot that takes over the screen.
- `Inspector`: context, assumptions, evidence, dependencies, validation results and history, shown through progressive disclosure.
- `ActivityPanel`: real run events, checkpoints and recovery actions. It never shows invented percentages.

Server state goes through one fetch and cache hook over the read model. Do not keep a second copy of authoritative state in the browser, which AGENTS.md also requires.

### 7.2 State-specific views (§12)

Build one view per execution state. Each view is a pure function of the stage's state and readiness:

- `INACTIVE` shows the purpose, prerequisites, existing documents, deliverables and a Start or Continue button.
- `ACTIVE` shows the specific reason (queued, gathering context, generating, validating or awaiting input), a Cancel button and partial content.
- `FINISHED` shows the document, summary, evidence limitations, history, review status and downstream actions.
- `ERROR` shows a plain-language message, the operation that failed, whether it can be recovered, the last checkpoint and the right action. Diagnostics are collapsed by default.
- No view exposes prompts, credentials or stack traces.

### 7.3 Accessibility (§12, §16, WCAG 4.1.3)

- Use one polite live region that announces state and reason changes only. It must not announce streamed tokens.
- Provide full keyboard paths, visible focus and `prefers-reduced-motion` support.
- Error messages are linked to their controls.

### 7.4 Visual design

- Keep the existing visual identity in `src/styles.css`.
- Keep information density low, show actions only where relevant, and design meaningful empty states.
- Show no confidence scores and no hidden reasoning. Show operation summaries and evidence instead.

## Tests to write first

- Component tests for each state view against fixture `StageExecution` objects.
- A Playwright test that navigates every stage in `INACTIVE` and sees zero requests to the run endpoints (EV-SM-03).
- An automated accessibility scan of each state view with `@axe-core/playwright` (a new dev dependency added with `bun add -d`), plus a keyboard-only walkthrough (EV-SM-21).
- A test that focus is kept while a run event updates the document.

## Deliverables

The workspace components, the four state views, the accessibility layer, and fixture-driven and browser tests.

## Exit criteria

- Phase 4 is wired and green.
- Every state view is reachable, uses live data and has no serious axe violations.
- A design review has been recorded.

## Risks

- **Regressing the inherited workbench.** Add the workspace as a route or mode and keep the existing workbench views working (EV-SM-23).
