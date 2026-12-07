---
id: USERLY-DESIGN-GUIDE
title: Userly product design guide
status: current
updated: 2026-12-07
redesign: docs/design/userly-unified/README.md
audience: design and code-generation tools, agents and human contributors
source_of_truth:
  tokens: src/styles/tokens.css
  motion: src/styles/motion.css
  primitives: src/components/ui/
  studio_display_model: src/components/workspace/view-model.ts
  progress_model: src/research/progress.ts
  ui_behaviour_spec: plans/state-management/base.md (sections 11, 12 and 16)
  design_review: plans/state-management/phases-0612/reviews.md
---

# Userly product design guide

This guide describes how Userly looks, behaves and speaks. It is written for tools and agents that generate or review Userly UI, so it states rules explicitly and names the code that implements each one.

**How to read the rules.** **MUST** and **MUST NOT** are hard constraints. A generated screen that breaks one is wrong. **SHOULD** is the default, and you need a stated reason to deviate. Values in `code` are real token names, class names or identifiers from the repository. Where the code and this guide disagree, the code wins for current behaviour. Record the difference in [Known drift](#13-known-drift-and-open-items) and don't silently "fix" it in generated output.

---

## 1. Product in one page

Userly is an automated UI/UX research workbench. A researcher frames one product decision, pins the code behind it, and drafts research that traces back to evidence. The first milestone covers one authorised, pinned repository and one web journey, run locally.

### Users

| User | Needs | Design consequence |
| --- | --- | --- |
| **Author** (researcher, product person, founder) | Get from a vague decision to a defensible study plan without learning the methodology first. | Always show the next step. Explain status in plain language. Hide tools until they are relevant. |
| **Reviewer** (an independent human) | See what was produced, what it rests on and what is still unknown, then approve or hold. | Show provenance, revisions and evidence limits. Never present an author's output as approved. |
| **Agent** (a coding or research tool) | Compact, ID-addressed instructions it can execute with minimal tokens. | Offer agent-style views (for example the `human`/`agent` toggle in change propagation) alongside the human view. |

### What the product promises

1. **Honesty over polish.** The UI never claims more than the system knows. A finished document is a plan, not evidence. A drafted stage still waits on participant evidence. Progress is counted, never simulated.
2. **Nothing happens behind the user's back.** Opening or navigating to a stage never starts model work (`autoStart: false` in `view-model.ts`). Every run is started by an explicit action.
3. **Saved work is safe.** Every error message says what was kept. Conflicting edits are both preserved until the user chooses.
4. **One obvious next step.** At any moment the user can see what to do next and why other steps are waiting.

### Things the product must never do

- MUST NOT fabricate claims, evidence, approvals, completion status, confidence scores or progress percentages.
- MUST NOT show hidden model reasoning, internal prompts, credentials, raw participant data or stack traces in the main UI. Technical detail goes behind a disclosure and is limited to codes and revision numbers.
- MUST NOT auto-generate content because a view opened.
- MUST NOT let a user approve their own work. Approval comes from an independent reviewer role.
- MUST NOT present a generic, unrestricted chatbot as the interface. The AI is a stage-specific collaborator with a stated role, objective and expected output.

---

## 2. Design principles

These principles decide trade-offs. They are listed in priority order.

1. **State is the interface.** Every screen is a pure function of authoritative state. Display logic belongs in view models (`displayStage`, `projectProgress`) that are free of React and I/O. Components render what those models return. Generated UI SHOULD follow the same split.
2. **Progressive disclosure.** Show the primary object (the document, the next step) and keep context, evidence, history and diagnostics one deliberate action away. Examples are the "Context, evidence and activity" disclosure, collapsed by default, and the "Technical details" disclosure on errors.
3. **Low density and calm.** Use few permanently visible buttons. Actions are contextual to state, and secondary section actions are quiet text buttons. Whitespace is generous and there is one primary action per region.
4. **Status needs text and shape as well as colour.** Every status has a glyph shape and a text label. Colour reinforces it but never carries it alone.
5. **Name the authority.** Distinguish browser drafts (local, unofficial) from authoritative backend records. Distinguish template text, generated text and the user's own text. Distinguish observations, inferences, hypotheses and unknowns.
6. **Recoverability is visible.** Every failure state shows what was affected, whether it can be retried, the last saved checkpoint and what to do.
7. **Accessible by construction.** Keyboard reachable, visible focus, one live region per concern, reduced motion respected and AA contrast. These are baseline requirements, not polish.

---

## 3. Visual identity

### 3.1 Character

The look is editorial, quiet and trustworthy. A serif display face sits over a neutral sans body on a complementary grey canvas, with near-white artifact surfaces, one warm sand paper tone and a single restrained dark turquoise accent. Think of a well-kept research notebook rather than a dashboard. Dark mode keeps the same relationships on a deep grey-green canvas; the sand tone becomes a warm dark paper. There are no gradients on surfaces (except the dot-grid graph canvas), no glassmorphism beyond the translucent sticky header, no illustration, no emoji in UI chrome and no decorative colour.

### 3.2 Colour tokens

All colour MUST come from these custom properties in `src/styles/tokens.css`. Don't introduce raw hex values in components or new stylesheets. Light values are the defaults on `:root`; dark values override the same names under `:root[data-theme="dark"]`. `color-scheme` follows the theme so native controls and scrollbars match.

**Neutrals**

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--canvas` | `#dfe4e3` | `#101514` | Page background, sunk insets inside cards, notes |
| `--rail` | `#d5dcda` | `#18201f` | Sidebar background |
| `--surface` | `#f9faf9` | `#1e2725` | Artifacts: cards, inputs, dialogs, toasts |
| `--surface-sunk` | `#edf0ef` | `#26302e` | Quiet hover fills, blocked nodes, neutral badges, tab rails |
| `--ink` | `#18201f` | `#edf2f0` | Primary text, headings |
| `--ink-2` | `#323d3c` | `#c9d3d0` | Secondary body text, labels |
| `--muted` | `#4c5856` | `#9aa8a4` | Captions, metadata, inactive nav icons |
| `--line` | `#d3dad8` | `#313d3a` | Default borders and dividers |
| `--line-strong` | `#bcc5c3` | `#44514d` | Hover borders, map edges |
| `--line-input` | `#76827f` | `#7b8985` | Input and control boundaries (3.81:1 light, 4.20:1 dark on `--surface`) |

**Accent (dark turquoise).** This carries every primary action and the "current" state. Nothing else uses it.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--accent` | `#0f5a58` | `#72c9c1` | Primary buttons, links, focus ring, current indicators, progress fill |
| `--accent-strong` | `#0a3f3e` | `#93dcd4` | Primary hover, current-nav text, text on sand surfaces |
| `--accent-soft` | `#d6e8e5` | `#163b38` | Selected or current backgrounds, "next" chips, focus halo |
| `--accent-tint` | `#b9d9d4` | `#1d4c48` | Drafted state fill, selection, soft borders |
| `--accent-ink` | `#f2f8f7` | `#07100e` | Text and icons on `--accent` and `--accent-strong` |

**Warm sand.** The third surface tone, for paper-like panels. It is never a status colour and stays distinct from the amber HOLD family.

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--sand` | `#d9cfbc` | `#17130e` | Expanded phase description on Home, darker than the page |
| `--sand-soft` | `#f0e9dd` | `#221d16` | Active phase halo, project focus card |
| `--sand-line` | `#c7bba7` | `#3b3327` | Border around sand surfaces |

**Semantic colours**

| Token pair | Light | Dark | Meaning, used only for this |
| --- | --- | --- | --- |
| `--hold` / `--hold-soft` | `#7d510b` / `#f3e8d1` | `#e2b46f` / `#382b16` | **HOLD, waiting, stale, review-pending.** Amber is never decorative. |
| `--danger` / `--danger-soft` | `#9b2f28` / `#f6e2de` | `#f2988f` / `#3b1e1b` | Errors, failed steps and BLOCK outcomes |
| `--ok` / `--ok-soft` | `#1c6247` / `#dcece3` | `#82d7ab` / `#153226` | Validated or completed outcomes where teal would read as "current" |

`--danger-line`, `--ok-line` and `--hold-line` are the matching soft borders. Tooltips use `--tip-bg` / `--tip-ink` in both themes. The phase-guide hero uses `--hero-bg` / `--hero-ink` so it stays a deep teal instead of a large bright mint block in dark mode.

**Rules**

- MUST use the accent only for primary actions, links, focus and the current or next state.
- MUST use amber only for hold or waiting semantics, and red only for errors or denials.
- MUST use sand only for paper-like surfaces, never for status.
- SHOULD pair each foreground with its `-soft` background (for example `--hold` on `--hold-soft`).
- The user chooses System, Light or Dark from the topbar or Settings. An explicit choice wins over the device and is stored under `userly.theme.v1`; System follows `prefers-color-scheme`.
- A theme switch changes every surface in the same frame. `applyDocumentTheme` sets `data-theme-switching` on `<html>` for one frame, and `motion.css` suppresses transitions while it is present, so hover-state colour transitions never stagger the switch. `tests/browser/theme.spec.ts` runs axe on every area in both themes, including after a live switch.

**Measured contrast (WCAG 2.x), light**

| Pair | Ratio | Passes |
| --- | --- | --- |
| `--ink` on `--canvas` | 12.92 | AAA |
| `--ink-2` on `--surface` | 10.74 | AAA |
| `--muted` on `--surface` / `--canvas` / `--rail` | 7.07 / 5.76 / 5.31 | AA body text |
| `--accent` on `--surface` / `--canvas` / `--rail` | 7.65 / 6.23 / 5.75 | AA |
| `--accent` on `--accent-soft` | 6.30 | AA |
| `--accent-strong` on `--accent-soft` | 9.22 | AAA |
| `--accent-ink` on `--accent` | 7.45 | AAA |
| `--hold` on `--hold-soft` | 5.66 | AA |
| `--danger` on `--danger-soft` | 5.95 | AA |
| `--ok` on `--ok-soft` | 5.94 | AA |
| `--line-input` on `--surface` | 3.81 | Passes 1.4.11 for control boundaries |
| `--ink-2` / `--muted` on `--sand` | 7.28 / 4.79 | AA |
| `--accent-strong` on `--sand-soft` | 9.70 | AAA |

**Measured contrast (WCAG 2.x), dark**

| Pair | Ratio | Passes |
| --- | --- | --- |
| `--ink` on `--canvas` | 16.29 | AAA |
| `--ink-2` on `--surface` | 9.99 | AAA |
| `--muted` on `--surface` / `--canvas` / `--rail` | 6.20 / 7.47 / 6.73 | AA body text |
| `--accent` on `--surface` / `--canvas` / `--rail` | 7.90 / 9.51 / 8.57 | AA |
| `--accent` on `--accent-soft` | 6.31 | AA |
| `--accent-strong` on `--accent-soft` | 7.82 | AAA |
| `--accent-ink` on `--accent` | 9.95 | AAA |
| `--hold` / `--danger` / `--ok` on their soft fills | 7.21 / 6.96 / 8.08 | AAA |
| `--line-input` on `--surface` | 4.20 | Passes 1.4.11 for control boundaries |
| `--ink-2` / `--muted` on `--sand` | 12.07 / 7.49 | AAA / AA |
| `--accent-strong` on `--sand-soft` | 10.70 | AAA |

MUST NOT lighten text below `--muted`, and MUST NOT fade controls with opacity to make them look secondary. axe rejected a hover-only fade on section actions. Disabled controls (`opacity: .55`) are the one exception, because WCAG exempts disabled controls.

### 3.3 Typography

| Token | Stack | Use |
| --- | --- | --- |
| `--font-display` | Charter, "Iowan Old Style", "Source Serif Pro", "Palatino Linotype", Georgia, serif | `h1`, `h2`, brand wordmark, project names |
| `--font-body` | ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif | Everything else |
| `--font-mono` | ui-monospace, "SF Mono", Menlo, Consolas, monospace | Code, IDs, digests, agent prompts, JSON command data |

All of these are system fonts, so no web fonts are loaded. Keep it that way unless there is a licensing and performance review.

**Type scale.** Seven steps, defined in `tokens.css`. `tests/design-tokens.test.ts` fails on any other `font-size`.

| Token | Size | Use |
| --- | --- | --- |
| `--text-xs` | 12px | Tags, badges, metadata, legends |
| `--text-sm` | 13px | Secondary text, nav, labels, table cells |
| `--text-md` | 15px | Body (the `body` default) |
| `--text-lg` | 18px | Card titles, section headings (`h2` default) |
| `--text-xl` | 24px | Focus-card headings |
| `--text-2xl` | 28–36px fluid | Page `h1` (the `h1` default) |
| `--text-hero` | 40–56px fluid | Welcome hero only |

Three weights only: **400**, **500** and **600**. Page titles are display face at 500, headings at 600.

**Rules**

- Headings use `letter-spacing: -.012em` (display) and never use all caps. The one uppercase style is the section origin label (`.studio-origin`, `.04em` tracking).
- Use `font-variant-numeric: tabular-nums` for counts, revisions, step tallies and times.
- Keep prose to about 58–72ch (`max-width: 58ch` and `72ch`, or `36–46rem`).
- Use `overflow-wrap: anywhere` on any container that may hold IDs, paths or digests.

### 3.4 Shape, elevation and spacing

| Token | Value | Use |
| --- | --- | --- |
| `--r-xs` | `4px` | Badges, keyboard hints, gate chips |
| `--r-sm` | `6px` | Buttons, inputs, notes, nav items, tooltips |
| `--r-md` | `10px` | Cards, list containers, toasts, map nodes |
| `--r-lg` | `16px` | Focus cards, map board, dialogs, phase guide |
| `--r-pill` | `999px` | Stage strip chips, "Next" chip in the header |
| `--shadow-float` | `0 14px 34px -14px rgb(30 31 29 / .32), 0 2px 6px rgb(30 31 29 / .06)` | Only on floating layers: tooltips, toasts, skip link |

- Layers use `--z-raised`, `--z-sticky`, `--z-tooltip`, `--z-toast` and `--z-skip`.
- Cards are flat (a `1px solid var(--line)` border on `--surface`) and have no shadow. Elevation is reserved for things that float above the page.
- Dialogs use a stronger one-off shadow and a blurred `rgb(30 31 29 / .38)` backdrop.
- Spacing uses a 2px-based scale. Common steps are 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 28 and 32. Card padding is `16px clamp(16px, 3vw, 24px)`. Page padding is `28px clamp(20px, 3.6vw, 48px) 80px`.
- Main content is capped at `1240px`, and project pages and the overview at `1040px`.

### 3.5 Iconography

- One inline SVG set lives in `src/components/ui/Icon.tsx`: 24×24 viewBox, `stroke="currentColor"`, `strokeWidth 1.65`, round caps and joins, no fills. The default size is 20, with 16–18 in nav and 12–14 in glyphs.
- Icons are always `aria-hidden`. The adjacent text, or an `aria-label` on an icon-only button, carries the meaning.
- To add an icon, add a path to the `glyphs` map in the same stroke style. MUST NOT import an icon library or mix filled and outlined styles.

| Icon | Meaning |
| --- | --- |
| `brand` | Userly mark (in a 32px teal rounded square, radius 9px) |
| `home`, `map`, `spark`, `server` | Overview, project map, research studio, workflow API |
| `intake`, `repo`, `graph`, `drafts`, `check`, `cycle` | Research intake, repository snapshot, evidence graph, drafts, evidence checks, change propagation |
| `compass`, `book`, `list`, `flask` | Research phases, methodology, plan, evaluations |
| `done`, `target`, `ring`, `clock`, `lock` | Status: done, next, ready, waiting, blocked |
| `search`, `chevron`, `arrow`, `close`, `info`, `refresh` | Utility |

---

## 4. Layout and information architecture

### 4.1 The shell

```
┌──────────────┬──────────────────────────────────────────────────┐
│ Brand        │ Top bar: Home › Area › View ····· [Next: …] [Search ⌘K] │
│ Project ▾    ├──────────────────────────────────────────────────┤
│ (switcher)   │ Area tabs (views inside the area)                 │
│              │ Page heading (title + one-line description)       │
│ Home         │ Content…                                          │
│ Studio       │                                                   │
│ Knowledge    │                                                   │
│ Product      │                                                   │
│  impact      │                                                   │
│ ──────────   │                                                   │
│ Library      │                                                   │
│ Settings     │                                                   │
└──────────────┴──────────────────────────────────────────────────┘
```

- **Four work areas** (Home, Studio, Knowledge, Product impact), then **Library** and **Settings** below a divider. An area with the next step shows a `next` glyph.
- The **project switcher** is always visible, at every width. It lists the browser draft and the authoritative workflow project separately and never merges them.
- The **sidebar floats**: an inset card 16px from the viewport edge, with its own scroll and a maximum height of the viewport. The content column starts after its rail, so the card never covers the page.
- A close chevron in the brand row folds the sidebar. The slim edge handle at mid-left stays visible with a "Show navigation" tooltip, so the navigation can always be restored. A wide-screen choice is remembered; a narrow screen always starts with the drawer closed.
- Busy views fold their secondary panels with `Panel` (`src/components/ui/Panel.tsx`): the heading is a button with `aria-expanded` and `aria-controls`, and the content collapses in place. Primary content starts open.
- The top-bar "Next" pill is hidden where the page already leads with the next step (Home and the Studio workspace).
- `.shell-main` receives focus on every route change. A skip link comes first.

### 4.2 Routing and views

Routing is hash based and resolved by the pure `resolveRoute()` in `src/routes.ts`. Legacy hashes are replaced in place with `history.replaceState`. Unknown hashes show *Page not found*. Every view sits inside `ViewBoundary`, so a failed lazy chunk shows a recoverable message instead of a blank page.

| Hash | View |
| --- | --- |
| `#home` | Welcome (no project) or project home |
| `#studio` | Studio workspace: the lifecycle and the next action |
| `#studio/frame`, `#studio/codebase`, `#studio/artifacts[/kind]` | Research intake, repository snapshot, research drafts |
| `#studio/<stage>` | Documentation stages (ideation … deployment) |
| `#knowledge` | Intelligence map |
| `#knowledge/evidence`, `#knowledge/checks`, `#knowledge/activities` | Evidence graph, evidence checks, research activities by purpose |
| `#impact` | Change propagation |
| `#library`, `#library/G01`…`G05`, `#library/methodology` | Library index, phase guides, research methods |
| `#settings`, `#settings/workflow[/section]`, `#settings/integrations` | Settings, workflow service, research integrations |
| `#settings/plan`, `#settings/evaluations`, `#settings/engine` | Developer reference (collapsed under Settings) |

The full legacy mapping is in `docs/design/userly-unified/README.md` §2. Document titles follow `{View title} · Userly`.

### 4.3 Progressive reveal of tools

`visibleTools()` in `src/research/progress.ts` decides which project tools appear:

- **Always:** Research intake, Repository snapshot.
- **After the study is framed** (a decision or journey exists): Evidence graph, Research drafts and Change propagation. Graph and drafts also appear if snapshots or drafts already exist.
- Hidden tools are named in a hint so they are discoverable, not secret: "Evidence graph and Research drafts open once you frame the study."

MUST keep this pattern for new tools. Hide what isn't useful yet, and say when it will appear.

### 4.4 Responsive behaviour

| Breakpoint | Change |
| --- | --- |
| ≤1100px | Sidebar narrows to 228px |
| ≤1080px | Studio becomes a single column (review M10) |
| ≤900px | Focus row stacks, and phase links go to 3 columns |
| ≤850px | The floating sidebar becomes a drawer over a scrim, opened from the edge handle and closed with the brand-row chevron, Escape or the scrim. The nav becomes 2 columns and the drawer starts closed. |
| ≤760px | Project map lanes stack vertically and edges are hidden |
| ≤650px | Form fields go to one column, the search label and shortcut are hidden (icon only), and the header "Next" pill is hidden |
| ≤420px | 14px page gutters, and the toast spans the full width |

Wide content (the map board, `min-width: 980px`) scrolls horizontally inside its own container and never scrolls the page.

---

## 5. Status and state language

Userly has **two independent status systems**. Never merge them, and never use one's vocabulary for the other.

### 5.1 Browser project progress (`StageStatus`)

This applies to the workbench project steps (intake through delivery issue), derived by `projectProgress()`. It is read-only and never implies research approval.

| Status | Label | Short label | Glyph | Visual |
| --- | --- | --- | --- | --- |
| `done` | Inputs saved | Saved | `done` | Solid teal circle, light icon |
| `drafted` | Drafted, awaiting evidence | Drafted | `drafts` | `--accent-tint` fill |
| `next` | Up next | Up next | `target` | `--accent-soft` fill and teal ring. On the map it glows once. |
| `ready` | Ready to start | Ready | `ring` | White with a `--line-strong` ring |
| `waiting` | Waiting on earlier steps | Waiting | `clock` | Amber. Chips and nodes use **dashed** borders. |
| `blocked` | After the proof of concept | Later | `lock` | Sunk grey with no border |

- Context-lane steps become `done` when settled. Research-lane steps become `drafted`, never `done`, because a draft still needs reviewed participant evidence.
- Exactly one stage is `next`, which is the first unblocked, unsettled stage. Later unblocked stages are `ready`.
- `waiting` detail text names the missing steps: "Comes after Frame the study and Pin the codebase."
- A draft saved from older inputs is **stale**: "The saved draft uses older inputs. Save it again." It shows a `refresh` icon on an amber warning.
- Use the full label in accessible names and tooltips, and the short label only in tight visual space.

### 5.2 Research studio execution (`ExecutionState` × `StatusReason`)

Studio stages (Ideation, Discovery, PMF, POC, Usability, Deployment) each have one of four execution states plus a reason. The headline comes from the state and the status line from the reason.

| State | Headline | Tone | Badge |
| --- | --- | --- | --- |
| `INACTIVE` | Ready when you are | neutral | `available`, `incomplete` (has a document or was cancelled), `blocked` (prerequisites unmet) or `stale` |
| `ACTIVE` | In progress | progress | `incomplete` |
| `FINISHED` | Finished | success | `completed` |
| `ERROR` | Needs attention | error | `attention` |

The reason text is canonical. Reuse it verbatim from `reasonText` in `view-model.ts`:

| Reason | Text |
| --- | --- |
| `NOT_STARTED` | Not started. Nothing runs until you start it. |
| `MISSING_PREREQUISITES` | Waiting for earlier documentation to be finished. |
| `QUEUED` | Queued. The run will begin shortly. |
| `GATHERING_CONTEXT` | Gathering the project context this stage needs. |
| `AWAITING_INPUT` | Waiting for your answer before continuing. |
| `GENERATING` | Preparing the draft from validated context. |
| `VALIDATING` | Checking the draft against the document structure. |
| `AWAITING_REVIEW` | Draft ready for your review. |
| `AWAITING_APPROVAL` | Waiting for an independent reviewer. |
| `VALIDATED` | Documentation finished and validated. |
| `STALE` | An input changed. Your content is kept; review what needs updating. |
| `CANCELLED` | Cancelled. The last saved checkpoint is kept. |
| `FAILED` | The run stopped. Saved work is safe. |
| `INTERRUPTED` | The run was interrupted. Saved work is safe. |

**Badge colours (semantic intent).** `completed` uses ok green, `stale` uses hold amber, `attention` uses danger red, and `blocked`, `available` and `incomplete` are neutral. The colours come from the semantic token pairs.

### 5.3 Gate outcomes

Research gates (G01–G05) produce **PASS**, **HOLD** or **BLOCK**.

- **PASS** applies only to the evaluated action. Don't render it as "phase complete".
- **HOLD** preserves safe drafts and lists prerequisites. Use amber and a list of what is needed.
- **BLOCK** denies the action. Use danger red and the reason. Offer no retry unless one is valid.

### 5.4 Readiness is four separate facts

A finished studio stage shows four lines and never collapses them into one score (`readinessNotes()`):

1. Document validation: passed, failed or not yet validated.
2. Research readiness. The default is "Research not yet performed: documentation is a plan, not evidence."
3. Evidence completeness: complete, partial or none recorded.
4. Human approval: approved, pending or not requested.

---

## 6. Components

Each entry gives purpose, anatomy, states and rules. The class names are the current implementation.

### 6.1 Buttons

| Variant | Class | Look | Use |
| --- | --- | --- | --- |
| Primary | `.button-primary`, `.work-primary` | Teal fill, `--accent-ink` text, 42px (40px in cards) minimum height, `--r-sm` | The single most important action in a region |
| Secondary | `.work-card button` (default) | White, `--line-strong` border, ink text | Other state-valid actions |
| Quiet | `.button-quiet`, `.studio-quiet` | Transparent with teal or ink-2 text, and a border only on hover or focus | Per-item secondary actions (Edit, Regenerate) and hero secondary actions |
| Icon | `.icon-action` | 38px square, bordered | Dismiss, menu, map, help. MUST have an `aria-label`. |
| Text link button | `.studio-link` | Teal text, no chrome | Inline toolbar actions |

**Rules**

- There is at most **one** primary button per card or action group. In the studio it is the first non-export action that `actionsOf()` returns.
- Labels are verb-first and specific: "Start documentation", "Mark complete", "Reopen for revision", "Keep revision 4". Never "Submit", "OK" or "Click here".
- While an action is pending, disable the whole group and replace the label of the action in flight with "Working…" (or "Saving…"). MUST NOT show spinners without text.
- `:active` nudges by `translateY(1px)`. Hover darkens to `--accent-strong`.
- Minimum target size is 34–38px for icon buttons and 36–42px for text buttons.

### 6.2 Status glyph (`StatusGlyph`)

A 20px circle (16–22px by context) holding a stroke icon, styled by `data-status`. It is always `aria-hidden`, so pair it with visible text or an `sr-only` label. It is used in nav items, stage strips, map nodes, the "Next" pill and the focus card eyebrow.

### 6.3 Stage strip (`StageStrip`)

A row of pill links showing the stages handled in the current view, each with a glyph, title and tooltip (full status plus detail). The current step uses `aria-current="step"` with a teal border and soft fill. Waiting steps are dashed. This puts progress where the work happens.

### 6.4 Work card (`.work-card`)

This is the main container for a unit of work.

```
┌ .work-card ───────────────────────────────────────────┐
│ .work-heading:  h2 + muted description     [badge]    │
├───────────────────────────────────────────────────────┤
│ .work-content / .work-form                            │
│   fields, lists, notes                                │
│   .work-actions  [Primary] [Secondary] [Secondary]    │
│   .work-error (if a user action failed)               │
└───────────────────────────────────────────────────────┘
```

- The badge (`.work-badge`, `.studio-badge`) is small text on a soft fill with a 4–5px radius. It always contains text.
- `.work-note` is a sunk informational panel on `--canvas`. Use it for reassurance and constraints ("Nothing runs until you start it.").
- `.work-details` is a native `<details>` disclosure with a teal summary. Use it for optional or technical information.
- `.work-error` is danger text on `--danger-soft`, semibold. It is used only for the failure of an action the user just took.

### 6.5 Forms

- Labels sit above inputs as column flex with a 5px gap, `.84rem` and weight 600. Every input has a visible label. Visually hidden labels are acceptable only when the context is unambiguous, for example the section editor that sits under its section title.
- Inputs are at least 42px high with `--line-strong` borders and `--r-sm` corners. Focus shows a teal border plus a 3px `--accent-soft` halo and no outline.
- Use a two-column grid (`.fields`), with `.wide` spanning both columns. It collapses to one column at 650px or below.
- Checkboxes use `accent-color: var(--accent)` in a 42px row.
- Textareas resize vertically and have explicit `maxLength` limits (4000 for answers, 12000 for sections).
- Validate on submit with a specific message, for example "Answer at least one question, or cancel the run to continue later."

### 6.6 Tooltip and HelpTip

- `Tooltip` wraps a focusable trigger and links it with `aria-describedby`. It opens on hover (not touch), on focus or on click, and closes on Escape or blur. Placement is `top`, `bottom` or `right`.
- `HelpTip` is an ⓘ icon button whose tooltip explains nearby content.
- Visual: dark surface, `.8rem`, 260px maximum width, `pointer-events: none`, 140ms rise.
- Tooltips are supplementary. MUST NOT put the only copy of required information or an action inside a tooltip. Tooltips are suppressed in the mobile nav.

### 6.7 Toast

- Fixed bottom-right with an icon disc (teal check or red info), text, an optional follow-up link and a dismiss button.
- After a successful save the toast SHOULD offer the next step ("Next: Draft the survey guide").
- Toasts are visual only. Announcements go through two dedicated live regions in `App`: polite for success and assertive for errors. Dismissing a focused toast returns focus to `main`.
- One toast at a time. A route change clears it.

### 6.8 Search (command palette)

- Opens with ⌘K or Ctrl+K, or from the "Find a workflow" button. It is a native `<dialog>` opened with `showModal()`.
- Title "Search", field label "Search Userly". It covers pages, project steps, saved drafts, studio documentation stages and phase guides, and each result names its kind. Matching is case-insensitive, with every term against label, kind, keywords and destination.
- The result count is announced politely. Empty state: "Nothing matches your search. Try a page name, a step or a draft type."
- The first Escape closes the dialog, even with text in the field.
- Closes on Escape, backdrop click, the close button or selection.

### 6.9 Overview

**Welcome (no project):**
- Hero `h1` "Make better product decisions." with one-sentence support copy: "Frame one decision, pin the code behind it, and draft research that traces back to evidence."
- Primary "Start research", quiet "Explore the workflow", and a HelpTip about browser drafts.
- Six lane dots (Context → Live) that wake in sequence (90ms stagger). The first dot is filled teal.
- "How a study moves" phase links grid.

**Project home:**
- Project name `h1` and "N of M steps have inputs. Journey: …".
- A **focus card** for the next step: eyebrow (glyph, "Up next", gate chip), title, summary, an optional stale warning and the primary action using the stage's imperative `action` label.
- A **mini map**: six lanes of 13px squares coloured by status, linking to `#map`.
- Recent drafts list (latest 3) with stale markers in amber.
- When every step is drafted: "Every proof-of-concept step has a draft. Review the drafts with participant evidence before any gate can pass."

### 6.10 Project map

- A board of six lanes (Context, Survey, PMF, Usability, Development, Live), each headed with its name and a gate chip link.
- Nodes are cards with a status row (glyph and label), a title and a summary, styled per status as in section 5.1.
- Dependency edges are SVG paths: dashed `--line-strong` by default and solid teal at 55% once settled. Hovering or focusing a node traces its edges. Untraced nodes dim to 45% and untraced edges to 18%.
- A circular meter (68px) shows the settled share. The legend lists every status with its glyph.
- At 760px or below, lanes stack and edges are removed.

### 6.11 Research studio

```
Toolbar: Project <id> ······························ [Disconnect]
Lifecycle nav: ① Ideation [Completed] ② Discovery [Stale] ③ PMF [Blocked] …
┌ main column (1.65fr) ───────────────┐ ┌ side column (min 260px) ──────┐
│ Stage state card (per state)        │ │ Collaborator panel             │
│ Artifact workspace (document)       │ │ ▸ Context, evidence & activity │
└─────────────────────────────────────┘ └────────────────────────────────┘
```

- **Lifecycle nav** (`LifecycleNav`): an auto-fit grid of numbered stage cards, each with a step number, label and state badge. The current stage has a teal ring, soft fill, and a **bold, underlined** label as a non-colour cue. Selecting a stage only navigates.
- **Stage state card** (`StageStateView`): one body per execution state, following the spec in `base.md` §12.
  - INACTIVE: purpose, a prerequisites fact list, existing documentation, research phases and gates, deliverables, and the note "Nothing runs until you start it. Opening this stage never calls a model."
  - ACTIVE: the reason line with a pulse dot only when busy, the last recorded run step, "Drafting with" (templates or provider), "Working from" (project facts), and the note "You can cancel at any time and keep saved work…".
  - FINISHED: document title, revision and validation, then **Evidence limitations** (the four readiness facts), then the note that later stages inherit this and nothing new is generated on open.
  - ERROR: plain-language message, then facts (affected operation, recoverable, last saved checkpoint, what to do), then a "Technical details" disclosure with the code, attempt and state revision.
- **Artifact workspace**: document title and "Revision N · validation X · reason". Each section shows its title, an origin label (**Template**, **Generated** or **Your text**, with amber for generated) and its body ("Not yet written." when empty). Quiet Edit and Regenerate actions are described by the section title.
  - A local draft is never overwritten by refreshed server content.
  - Editing is paused during a run, and the UI says so. A FINISHED stage must be reopened to edit. Regenerating a section reopens it automatically, and the UI says that too.
- **Conflict resolver**: "Two versions were saved at the same time." It shows only differing sections side by side and offers "Keep revision A" and "Keep revision B". Nothing is discarded until the user chooses.
- **Collaborator panel**: role as the heading (for example "UX researcher"), objective, interaction style, expected output, and a plain statement of whether a model is used. When `AWAITING_INPUT` it shows "Questions that affect this document". Unanswered questions are recorded as explicit unknowns.
- **Polling** happens only while some stage is ACTIVE (every 1s). State-change announcements fire only when a stage's state or reason changes.

**Collaborator roles (one per stage)**

| Stage | Role | Interaction style |
| --- | --- | --- |
| Ideation | Product strategist | Concise and strategic. Ask only for facts that change the vision; record everything else as unknown. |
| Discovery | UX researcher | Methodical and neutral. Separate hypotheses from evidence in every section. |
| PMF | Market researcher | Sceptical and quantitative. Prefer measures that could prove the idea wrong. |
| POC | Product and design reviewer | Pragmatic and scope-conscious. Push back on scope that does not test a risk. |
| Usability | Usability researcher | Careful and participant-centred. Keep ethics and consent explicit. |
| Deployment | Continuous improvement researcher | Operational and privacy-conscious. Everything here is a plan, never an action. |

### 6.12 Change propagation

- A segmented `human` / `agent` toggle (radio inputs styled as a pill switch).
- **Human** style: a plain-language overview, "The change", "Documents to refresh" and a numbered "What to do next" checklist ending in reviewer confirmation.
- **Agent** style: a compact `key=value` overview, an ID-addressed sequence (`P01`, `D01`…) and one fenced prompt per step with LOAD ONLY, TASK, COMMAND, GATE, RULE and BUDGET lines.
- The tool sequence is a numbered chip row. Backward steps are amber-tinted, the origin is teal-tinted, and tool switches are offset.
- Token figures are static estimates and MUST be labelled as such ("about N% less effort").

### 6.13 Workflow API view

- A metrics row of 4 stats (tabular numerals, `1.35rem`, teal-strong, with a left accent rule), then underline tabs, then two-column master/detail lists. The selected row has a teal inset bar and `aria-pressed`.
- Command data editors use the monospace face.
- This view shows **authoritative** state. Visually label it as such and keep it separate from browser drafts.

### 6.14 Empty, loading and error states

| Situation | Pattern | Example copy |
| --- | --- | --- |
| Empty list | `.empty-state` panel with a reason and how to fill it | "No workflows match your search." |
| Empty section | Muted inline text | "Not yet written." |
| Lazy view loading | `role="status"` muted line | "Loading research studio…" |
| Inline async load | `role="status"` | "Loading both versions…" |
| Failed user action | `.work-error` with `role="alert"`, receiving focus | "The change could not be saved. Your text is kept." |
| Background failure | `role="status"` (not alert) | A workspace refresh error |
| Stage failure | ERROR body (section 6.11) | Message, recoverability, checkpoint and action |

Every empty state SHOULD say what will appear and what unlocks it. Never show a blank region.

---

## 7. Motion

The philosophy, from `motion.css`, is that motion answers state changes and nothing loops.

| Animation | Duration and easing | Trigger |
| --- | --- | --- |
| `view-in` (6px rise and fade) | 240ms, `--ease-out` | Route change |
| `rise-in` (4px) | 300–340ms | Project card, focus card, "Next" pill appearing |
| `tip-in` (scale .97) | 140ms | Tooltip open |
| `toast-in` | 260ms | Toast |
| `dialog-in` | 180ms | Search dialog |
| `dot-wake` | 500ms, 90ms stagger | Welcome lane dots |
| `next-glow` | 1.6s, **once**, 400ms delay | The "next" node on the map |
| Progress or meter fill | 500–600ms transform or dasharray | Value change |
| Hover transitions | 120–150ms | Colour, border, 1px lift on map nodes |

- `--ease-out: cubic-bezier(.2, .7, .2, 1)` is the only easing curve.
- MUST honour `prefers-reduced-motion: reduce`, which reduces all animations and transitions to about 0.
- MUST NOT add looping, attention-seeking or decorative motion. Persistent chrome (the project card, the Next pill) moves in with `slide-in`, which never fades text.
- MUST NOT simulate work with animated progress bars, typing effects or fake step tickers.

---

## 8. Accessibility requirements

These are hard requirements, verified by axe in the Playwright suite.

- **Keyboard:** everything is reachable and operable. ⌘K or Ctrl+K opens search, Escape closes tooltips and dialogs, and a skip link comes first.
- **Focus:** a global `:focus-visible` style (2px teal outline, 3px offset). On a route change focus moves to `main`. After a studio action or stage change it moves to the state heading (`tabIndex=-1` with a visible ring). After a failed action it moves to the error message.
- **Live regions:** one polite region for success and state changes, and one assertive region for errors at app level. The studio has exactly one state-change region. MUST NOT announce streamed tokens, polling ticks or unchanged state.
- **Roles:** `role="alert"` is only for failures of the action the user just took. Background problems use `role="status"`.
- **Names:** visible labels stay the accessible name. Don't override them with `aria-label`; describe with `aria-describedby` instead. Badge text inside a link is part of its name and is not attached again as a description.
- **Current location:** `aria-current="page"` in nav and `aria-current="step"` in strips. Toggle selections use `aria-pressed`.
- **Non-colour cues:** status glyph shapes, dashed borders for waiting, and bold plus underline for the current studio stage.
- **Forced colours:** current nav items, phase links, pressed graph nodes and the next map node get a `Highlight` outline.
- **Contrast:** see section 3.2. Don't use opacity to de-emphasise interactive text.
- **Language:** plain, short sentences, one idea per sentence (see section 9).

---

## 9. Voice, tone and copy

### 9.1 Voice

Calm, precise and candid. Userly sounds like a careful senior researcher: it says what is known, what isn't, and what to do next. It doesn't cheerlead, apologise at length or hype.

### 9.2 Rules

- **British English spelling:** authorise, behaviour, prioritise, sceptical, colour.
- **Sentence case** for every heading, button, label and badge.
- **Active voice and second person.** "You can cancel at any time." Not "The run may be cancelled by the user."
- **Short sentences**, one idea each. Avoid semicolons in UI copy (the two existing reason strings that use them are canonical).
- **Imperative, specific actions:** "Frame the study", "Pin a commit", "Link the journey file", "Draft the survey guide".
- **Always say what was kept** in errors and cancellations: "Saved work is safe." "Both versions are kept." "Your text is kept."
- **Say why something is waiting**, and name the prerequisite: "Comes after Survey guide."
- **Separate plans from evidence** wherever documentation could be mistaken for research: "documentation is a plan, not evidence."
- **Name the source of text:** Template, Generated or Your text, and "Deterministic templates (no language model)".
- **Use plain words.** Use technical terms (gate IDs, revision numbers, codes) as secondary metadata, and put internal identifiers behind disclosures.
- **No exclamation marks, emoji, "Oops", "Whoops", "Something went wrong!" or blame.**
- **Use numbers, not adjectives.** "3 of 8 steps have inputs" rather than "Good progress".

### 9.3 Error message formula

`[What happened, plainly]. [What is safe]. → Action: [the one thing to do].`

Reuse the catalogue in `src/workflow/exceptions.ts`. Examples:

| Code | Message | Action |
| --- | --- | --- |
| Timeout | The model took too long to respond. Saved work is safe. | Retry the generation. |
| Revision conflict | Someone changed this since you loaded it. Both versions are kept. | Reload and choose which version to keep. |
| Permission | You do not have permission for this action. | Ask the project owner for access. |
| Persistence | Your work could not be saved. | Keep this page open and retry saving. |
| Unexpected | Something unexpected went wrong. Saved work is safe. | Reset the stage and try again. |

### 9.4 Vocabulary

| Use | Avoid | Why |
| --- | --- | --- |
| Draft, drafted | Done, complete (for research outputs) | Drafts await evidence review |
| Inputs saved | Complete (for context steps) | Saving inputs doesn't make research pass |
| Finished (documentation) | Researched, proven | Finished documentation is still a plan |
| Approve for review / reviewer | Accept, sign off (by the author) | Approval is independent |
| Stale | Outdated, broken | Content is kept and only needs review |
| Hold | Pending, error | HOLD is a gate outcome, not a failure |
| Unknown | N/A, TBD, blank | Unknowns are explicit research objects |
| Browser draft | Saved project | Distinguishes local from authoritative state |
| Pinned commit / snapshot | Repo, code | Scope is one exact revision |

---

## 10. AI presentation rules

1. **Role, objective and output are always visible.** The collaborator panel states who the AI is acting as, what it is producing and whether a model is involved at all.
2. **Operations, not thoughts.** Show the last recorded run step ("Gathered project context", "Validated the draft", "Repaired invalid sections"), never chain-of-thought.
3. **Ask only decision-critical questions.** Questions appear only in `AWAITING_INPUT`, under "Questions that affect this document". Optional questions are marked "(optional)". Unanswered questions become explicit unknowns.
4. **Mark provenance on every section:** Template, Generated or Your text.
5. **Give the user control at every step:** start, cancel (keeping the checkpoint), edit, regenerate a single section, reopen and reset. Regeneration is scoped to one section and never silently rewrites the whole document.
6. **No numbers without a defensible method.** No confidence scores or quality percentages. Effort estimates are labelled as estimates.
7. **The default is deterministic.** Without a configured provider, say so plainly: "Drafts come from deterministic templates; no language model is used."

---

## 11. Data, privacy and trust signals

- Label where data lives. Browser drafts get the HelpTip "Local drafts stay in this browser and are separate from authoritative workflow records." The Workflow API view represents authoritative state.
- Hold credentials in memory only, and never render them back. The connect form takes a bearer credential and nothing else.
- Never render raw participant data in general UI. Use pseudonymous IDs. Consent, retention and withdrawal state must be visible wherever participant data is referenced.
- Show stable IDs, revisions and digests as secondary monospace metadata so reviewers can trace provenance.
- Show history as appended revisions with reasons (for example `conflict_copy`), never as overwritten state.

---

## 12. Implementation conventions for generated UI

- **Stack:** React 19 and TypeScript, plain CSS with custom properties (no CSS-in-JS, Tailwind or component library), Vite, and Bun as the package manager.
- **Styles:** one stylesheet per surface in `src/styles/` (`tokens`, `base`, `motion`, `shell`, `work`, `panels`, `overview`, `map`, `studio`, `reference`, `runtime`). Add to the matching file, or create a new focused file and import it. Keep files under about 400 lines.
- **Tokens only.** No raw hex, `px` radii or shadows outside `tokens.css`. If a value is missing, add a token.
- **State-driven styling** through `data-*` attributes (`data-status`, `data-badge`, `data-tone`, `data-origin`, `data-direction`). Don't toggle ad-hoc class names.
- **Pure view models:** put display mapping in pure, tested functions next to the components (see `view-model.ts`). Components hold only local UI state, such as drafts, pending flags and errors.
- **Immutability:** state updates return new objects (`apply(change)` in `App.tsx` saves `change(previous)`).
- **Native elements first:** `<dialog>`, `<details>`, `<fieldset>`, `<dl>`, real `<button>`s and `<a href>`s for navigation.
- **Testing:** new interactive surfaces need a Playwright case with an axe check (`@axe-core/playwright`) and unit tests for any view-model logic.

---

## 13. Known drift and open items

These are recorded differences between this guide and the current code. Tools generating new UI SHOULD follow the guide. Tools editing existing code SHOULD fix drift only when asked.

| # | Area | Current behaviour | Intended |
| --- | --- | --- | --- |
| D1 (resolved, U1) | `studio.css` palette | Uses legacy indigo and slate hex values from an earlier branch: `#f1f3fa`, `#eef0f6`, `#3e4b68`, `#f1f0ff`, `#413d99`, a `#4d49cf` focus outline, and custom badge greens, ambers and reds (about 20 raw hex values outside `tokens.css`). | Map badges to tokens: `completed` → `--ok`/`--ok-soft`, `stale` → `--hold`/`--hold-soft`, `attention` → `--danger`/`--danger-soft`, neutral → `--surface-sunk`/`--muted`. Use the teal focus ring. |
| D2 (resolved, U1) | Change propagation chips | Origin `#f1f0ff` (indigo) and backward `#fff8ec` / `#e5c48c` | Origin uses `--accent-soft`/`--accent`, and backward uses `--hold-soft`/`--hold`. |
| D3 (resolved, U1) | Studio busy pulse | `.studio-pulse` looped infinitely, which contradicted "nothing loops". | Replaced with a static dot beside the text status. |
| D4 (resolved, U1) | Reduced-motion rule | Duplicated in `studio.css` and `motion.css` | Keep the single rule in `motion.css`. |
| D5 (resolved, U1) | Input border contrast | `--line-strong` on white is 1.72:1, below the 3:1 required by WCAG 1.4.11 for input boundaries | Darken input borders, for example with a new `--line-input` token at 3:1 or higher. |
| D6 | Review polish L11–L15 | Open | See `plans/state-management/phases-0612/reviews.md`. |
| D7 (resolved) | Dark mode | Not implemented, and tokens are light only | Light and dark token sets under `[data-theme]`, a System/Light/Dark preference in the topbar and Settings, and a pre-paint script that avoids a flash. |
| D8 (resolved, U1) | Tooltip colours | Hard-coded `#262724` and `#f3f4f1` | Promoted to `--tip-bg` and `--tip-ink`. |
| D9 (resolved, U2) | Type, weights, radii | About 20 font sizes, six weights and raw `4px`/`5px`/`9px` radii | Seven-step type scale, three weights and radius and layer tokens, enforced by `tests/design-tokens.test.ts` |

---

## 14. Review checklist

Use this checklist to accept or reject a generated screen.

- [ ] Uses only tokens from `tokens.css`. Teal only for primary, current or links. Amber only for hold or waiting. Red only for errors.
- [ ] Has one primary action per region, with verb-first sentence-case labels.
- [ ] Every status has text and shape as well as colour. Badges contain text.
- [ ] Opening the view starts no work and generates nothing.
- [ ] No fabricated progress, confidence scores or approvals. Plans are labelled as plans, not evidence.
- [ ] Errors state what happened, what is safe and the next action. Technical detail sits behind a disclosure.
- [ ] Empty, loading and error states are designed, with no blank regions.
- [ ] Keyboard path works and focus is visible and managed after actions. Live regions don't double-announce.
- [ ] Contrast is AA or better and interactive text isn't faded with opacity.
- [ ] Works at 420, 650, 850 and 1080px and wider. Wide content scrolls inside its container.
- [ ] Motion respects reduced motion, nothing loops and nothing simulates work.
- [ ] Copy uses British English, sentence case and plain words, with no exclamation marks or emoji.
- [ ] Browser-local and authoritative state are visibly distinguished.
- [ ] AI surfaces show role, objective, output, model or no model, and per-section provenance.
