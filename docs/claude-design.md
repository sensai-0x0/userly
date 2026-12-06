# Userly — Navigation & Design System Review

**Reviewed:** local build at `localhost:5173`, 7 Dec 2026
**Brief:** Userly is a UX research automation tool that carries a product from ideation → development → live feedback, and uses that feedback to improve the product.
**Scope:** every sidebar destination, the ⌘K switcher, the Overview, Project map and Evidence graph, plus computed styles and console output.

---

## 1. Summary

Userly's visual foundation is good. It has a restrained palette, a serif display face paired with a sans body, and a real token file. The problems sit above that layer:

1. **Three audiences share one menu.** Researchers and PMs (the product's users), the people building Userly (build plan, eval suites, implementation specs) and integrators (API) all see the same sidebar. About half of the sidebar is internal tooling.
2. **The phase model appears five times under four naming schemes.** Overview stepper, Overview cards, Research phase guide, Plan → Phase map and Project map each show the same journey differently.
3. **The most useful page is hidden.** *Project map* is the clearest picture of the product. It isn't in the sidebar and can only be reached through ⌘K or the "Frame the study" flow.
4. **The feedback loop is missing.** The brief promises ideation → development → feedback → improve. The IA is a straight line that ends at "Live", and "Change propagation" (the loop-back) is hidden.
5. **Tokens exist but aren't enforced.** One page renders up to 20 distinct font sizes (many fractional), six font weights and off-token radii.

The rest of this document covers what's wrong, the proposed IA, design-system fixes and a prioritised action list.

---

## 2. Navigation audit

### 2.1 Every destination and where it appears

| Destination | Route | Sidebar | ⌘K | Other entry points | Audience | Verdict |
|---|---|---|---|---|---|---|
| Overview | `#overview` | Get started | ✓ | Logo, "Workspace" breadcrumb | User | Keep → becomes **Home** |
| Project map | (palette) | **✗** | ✓ | "Frame the study" chips | User | **Promote: the main project view** |
| Research studio | `#studio` | Get started | ✓ | — | Integrator | **Duplicate of Workflow API**; move to Settings |
| Research intake | `#project/intake` | Get started | ✓ | "Start research", Project map | User | Keep as **Frame** step |
| Repository snapshot | `#project/repository` | Get started | ✓ | Project map | User/Setup | Keep inside **Frame** step |
| Evidence graph | — | ✗ (helper text only) | ✓ | Project map link | User | Keep → **Evidence** |
| Research drafts | — | ✗ (helper text only) | ✓ | — | User | Keep → **Drafts** |
| Change propagation | — | ✗ (helper text only) | ✓ | — | User | Keep → **Changes** (this is the feedback loop) |
| Research | `#G01` | Library | ✓ | "Explore the workflow", G01 card | User | **Duplicate of "Current state & intent"**; merge |
| Current state & intent … Live UX | `#G01`–`#G05` | ✗ | ✓ (5 items) | Overview cards | User | Fold into stage pages |
| Methodology | `#methodology` | Library | ✓ | — | Mixed | Keep **user-facing parts only**, rename |
| Plan | `#plan` | Library | ✓ | — | **Internal** | Remove from product nav |
| Evaluations | `#evaluations` | Library | ✓ | "View G01 evaluations" | **Internal** | Remove from product nav |
| Evidence checks | `#project/validate` | Library | ✓ | — | User | Move into **Evidence** (it's an action, not library content) |
| Workflow API | `#runtime` | Footer | ✓ | — | Integrator | Move to **Settings → Developer** |

### 2.2 Duplicates

- **Research = Current state & intent = Explore the workflow.** All three point to `#G01`. This causes a live React error: *"Encountered two children with the same key … #G01"*. Duplicate menu items are breaking rendering as well as confusing people.
- **Research studio = Workflow API.** Both pages show the identical "Connect a local project" form (Project ID + Bearer credential + synthetic fixture checkbox), word for word.
- **The phase model is rendered five times:**
  1. Overview stepper: *Context · Survey · PMF · Usability · Development · Live* (6 steps)
  2. Overview cards: *G01–G05* (5 cards)
  3. Research phase guide tabs: *G01–G05*
  4. Plan → Phase map: *1–5 / PHASE1–PHASE5*
  5. Project map columns: *Context G01 · Survey G02 · PMF G03 · Usability G04 · Development G04 · Live G05*
- **Project identity is asked for twice under different names:** "Project ID" (Studio / Workflow API, placeholder `study-fixture`) and "Project slug" (Intake, placeholder `checkout-research`).
- **Three different labels for the switcher:** button says "Find a workflow", modal says "Switch workflow", input says "Search workflows…". The list holds pages, not workflows.

### 2.3 Irrelevant to the product's users

These read as the build team's working documents and test harness:

- **Plan**: titled "Dual-harness plan". Tabs: *Build order, Gate policy, Open decisions, Dual-harness workflow, Evaluation loop, Evaluation tooling, Dependencies, Project files*. Mentions `spec/hook-gates.md` and "the two Claude Code hooks".
- **Evaluations**: `EV-WORKSPACE-01…10` test cases and a terminal command (`python3 .archive/active-plan/scripts/run_evals.py …`).
- **Methodology**: H1 reads **"Sensai reference"** (another project's name). Tabs include *Architecture, Memory model, Validation ADR*. The body refers to `SUPERVISOR.md` and "the metacognitive loop".
- **Implementation specifications** on every phase page: `GIT_PORT`, `GITHUB`, `LOCAL_GIT` … "12 contracts".
- **Workflow API**: an integration surface, not a daily destination.

None of this needs deleting. It belongs behind a developer flag, in a separate `/dev` route, or in the repo docs.

### 2.4 Labels that disagree with their page

| Sidebar / breadcrumb | Page H1 |
|---|---|
| Research | Research phase guide (breadcrumb: "Current state & intent") |
| Methodology | Sensai reference |
| Plan | Dual-harness plan |
| G01 card | Tagged **"POC"**, although G01 is current-state discovery |

### 2.5 Grouping and gating

- **"Get started" mixes onboarding with core work.** Intake and Repository snapshot are steps of a project, not a one-time setup.
- **"Library" mixes reference content with tools.** Evidence checks is an upload-and-validate action.
- **Gating is inconsistent.** The sidebar helper says *"Evidence graph and Research drafts and Change propagation open once you frame the study"*, but all three can be opened from ⌘K straight away. Either enforce the gate or drop the message. A paragraph of helper text in the middle of a nav list is a sign the IA is doing too much.
- **The status dots** beside Research intake (◎) and Repository snapshot (○) have no legend in the sidebar. The legend only exists on Project map.

### 2.6 First-run friction

- **Research studio** is the second item in the nav, and it opens on a form asking for a **Bearer credential**. For a research tool, that's a developer gate in front of the main room.
- Most pages are a single empty form with nothing explaining what you'll get. There are no empty states, examples or "Load sample" options, except on Repository snapshot, which has one and works better for it.

---

## 3. Proposed information architecture

Organise the product around **the project and its loop**, and move everything else out of the way.

```
Userly
├── Home                      ← project list, "Up next" across projects, recent evidence
│
├── [Project switcher ▾]      ← "Checkout research" etc.
│   ├── Map                   ← today's Project map: the spine, with % progress
│   ├── 1 Frame               ← Intake + Repository snapshot + Map journey to code   (G01)
│   ├── 2 Discover            ← Survey guide                                          (G02)
│   ├── 3 Validate            ← PMF experiment                                        (G03)
│   ├── 4 Test                ← Usability protocol / POC                              (G04)
│   ├── 5 Build               ← Decision memo + Delivery issue                        (G05)
│   ├── 6 Learn               ← Live UX capture + feedback                            (G06)
│   │      └─ "Feed back into Frame" → creates the next iteration
│   ├── Evidence              ← Evidence graph · Evidence checks · Drafts
│   └── Changes               ← Change propagation (what moved since last iteration)
│
├── Guides                    ← Research methods (user-facing parts of Methodology)
│
└── Settings
    ├── Connections           ← GitHub/repositories, project ID, credentials
    └── Developer (flagged)   ← Workflow API · Plan · Evaluations · Implementation specs
```

**Why this shape**

- **One phase model, one numbering.** Stages 1–6 match the six Project-map columns, which fixes Usability and Development both being "G04". If the G-codes have to stay internally, show them only as a small secondary tag.
- **Development becomes its own stage (Build)**, so the "from ideation **to development**" part of the brief shows up in the nav.
- **"Learn" closes the loop.** It is the one place live feedback arrives, and it starts the next iteration. That's the "feedback in order to improve" part of the brief, and it's missing today.
- **The Overview stepper and G-cards collapse into the Map.** Home shows each project's map in miniature, so the separate "How a study moves" strip isn't needed.
- **Sidebar depth: 2 levels at most, about 12 visible items**, down from 3 groups plus helper text plus a footer link, with 20+ more items hidden in ⌘K.

### 3.1 Old → new mapping

| Today | Becomes |
|---|---|
| Overview | Home |
| Project map (hidden) | Project → **Map** |
| Research intake + Repository snapshot | Project → **1 Frame** (two sections on one page, or tabs) |
| Research / Current state & intent (G01) | Merged into **1 Frame** as inline guidance |
| G02 Discovery & survey | **2 Discover** |
| G03 PMF exploration | **3 Validate** |
| G04 POC & usability | **4 Test** |
| Project-map "Development" column | **5 Build** |
| G05 Live UX | **6 Learn** |
| Evidence graph, Evidence checks, Research drafts | Project → **Evidence** |
| Change propagation | Project → **Changes** |
| Methodology ("Sensai reference") | **Guides → Research methods** (Principles, Research types, Intake fields only) |
| Research studio, Workflow API | **Settings → Connections / Developer** (one page, not two) |
| Plan, Evaluations, Implementation specs | **Settings → Developer** (feature-flagged) or removed from the app build |
| "Find a workflow" / "Switch workflow" | **"Go to…" (⌘K)**: same names as the sidebar, plus actions ("New project", "Run evidence check") |

---

## 4. Design system review

### 4.1 What's working

The `:root` token file is a solid base:

- **Colour:** `--canvas #f6f6f3`, `--surface #fff`, `--ink #1e1f1d`, `--muted #64665f`, `--accent #0f5a58`, plus semantic `--hold`, `--danger`, `--ok`, each with a `-soft` pair.
- **Type:** `--font-display` (Charter serif), `--font-body` (system sans), `--font-mono`.
- **Radius:** `--r-sm 6px`, `--r-md 10px`, `--r-lg 16px`.
- **Elevation and motion:** `--shadow-float`, `--ease-out`.

The calm serif/sans pairing and the deep-teal accent suit a "considered research" product. Keep them.

### 4.2 Where it breaks down

**Typography has no scale.**
Computed font sizes per page: Overview 14, Plan 16, Research phase guide **20**. Many are fractional (`10.8, 11.4, 11.7, 12, 12.6, 12.9, 13.125, 13.2, 13.5, 15, 16.5, 16.95, 19.5, 61.5px`), which points to `em`/`calc` sizes compounding on each other.
→ Define about 7 steps and use only those:

| Token | Size / line height | Use |
|---|---|---|
| `--text-xs` | 12 / 16 | Tags, meta, legend |
| `--text-sm` | 13 / 20 | Secondary text, table cells, nav |
| `--text-md` | 15 / 24 | Body (default) |
| `--text-lg` | 18 / 26 | Card titles, section headers (display font) |
| `--text-xl` | 24 / 30 | Page H2 |
| `--text-2xl` | 36 / 42 | Page H1 |
| `--text-hero` | 56 / 60 | Home hero only |

**Too many font weights.**
Six are in use: `400, 450, 500, 550, 600, 650`. The body font is the system UI stack, so 450/550/650 render differently, or snap to other weights, on Windows, macOS and Linux.
→ Use three: **400 regular, 500 medium, 600 semibold**.

**Off-token radii.**
`4px` and `9px` appear next to the 6/10/16 tokens.
→ Map 4 → `--r-sm`, 9 → `--r-md`. Add a lint rule (Stylelint `declaration-strict-value`) so raw values fail CI.

**Status has no single vocabulary.**
The Project map legend has six states (*Inputs saved, Drafted awaiting evidence, Up next, Ready to start, Waiting on earlier steps, After the proof of concept*). The sidebar shows two unexplained dot icons. Phase cards add "Human review" banners in `--hold`.
→ Create one **Status** component with fixed tokens and use it in the sidebar, the map, stage headers and the ⌘K list:

| Status | Icon | Colour token |
|---|---|---|
| Done | ✓ filled | `--ok` |
| In review / drafted | pencil | `--accent` |
| Up next | target | `--accent` (emphasised) |
| Ready | open circle | `--ink-2` (**not** faded) |
| Blocked / waiting | clock | `--hold` |
| Later | lock | `--muted` |

**"Ready" looks disabled.** On Project map, "Pin the codebase" is marked Ready but is greyed out like the Waiting cards. Ready items should look actionable.

**Contrast on faded cards.** Waiting/Later card text on the map looks well under WCAG AA 4.5:1. Use `--muted` on `--surface` (≈5.5:1) rather than lowering opacity or using a lighter grey.

### 4.3 Component issues seen

| Component | Issue | Where | Fix |
|---|---|---|---|
| Tooltip / popover | Renders **under** the content card and gets clipped; overlaps the "Frame the study" chip | Research intake, Repository snapshot | Portal to `body`, `z-index` token for overlays, collision-aware placement |
| Sub-nav tabs | Links run together with no spacing: "Research methodologyArchitectureMemory modelValidation ADR" | Methodology, Plan | Proper Tabs component with gap and active indicator |
| File input | Native unstyled "Choose File" | Evidence checks | Dropzone component matching inputs |
| Form placeholders | `study-fixture`, `checkout-research` look like pre-filled values | Studio, Intake | Use example-style hints ("e.g. checkout-research") or helper text below the field |
| Info (ⓘ) buttons | Many pages hide their explanation behind an icon | Overview, Intake, Snapshot, Evidence checks, Workflow API | Put one line of helper text in the page header and keep ⓘ for deep detail |
| Page header | Icon tile + H1 + subtitle on some pages; bare H1 on others (Research phase guide, Plan, Evaluations, Project map) | Throughout | One `PageHeader` component: breadcrumb, title, description, actions, status |
| Breadcrumb | Always "Workspace › Page", even inside a project | Throughout | "Projects › Checkout research › Frame" |
| Empty states | Most pages are just an empty form | Studio, Intake, Evidence checks, Workflow API | Add "what you'll get", a sample and one primary action. Repository snapshot's "Load sample snapshot" is the model to copy |
| Monospace codes | `EV-WORKSPACE-01`, `GIT_PORT` styled as primary content | Phase pages, Evaluations | Move out of user surfaces (see §2.3) |

### 4.4 Accessibility notes

- The accessibility tree shows **sidebar links with no accessible name**, while main-content links are named. Check whether the label text is inside an `aria-hidden` element or the links are icon-only for assistive tech.
- Several elements carry `aria-current` on one page (e.g. "Plan" twice, plus "Phase map"). Only the active nav item should have `aria-current="page"`. Tabs should use `aria-selected`.
- Three `<nav>` landmarks per page with no labels. Add `aria-label` ("Primary", "Breadcrumb", "Section").

---

## 5. Bugs found during the review

1. **Duplicate React key `#G01`.** Two nav items share the same href and key (Research + Current state & intent). Fixed by the de-duplication in §3.
2. **Research studio rendered blank on direct navigation** to `#studio`, with: *"Failed to fetch dynamically imported module: …/components/workspace/StageWorkspace.tsx"*. It loaded fine when reached by clicking. This may just be a stale Vite HMR chunk, but check a hard refresh on every deep link and add an error boundary with a retry so a failed lazy import doesn't leave a blank page.
3. **Project map labels two columns "G04"** (Usability and Development).
4. **G01 tagged "POC"** on the phase guide hero, although G01 is pre-POC discovery.

---

## 6. Prioritised actions

### Now (hours)
- [ ] Remove **Plan**, **Evaluations** and **Workflow API** from the sidebar and ⌘K (feature-flag them under `/dev`).
- [ ] Delete the **Research** sidebar item (duplicate of G01); this also fixes the React key error.
- [ ] Rename "Sensai reference" and hide the *Architecture / Memory model / Validation ADR* tabs.
- [ ] Add **Project map** to the sidebar as the first project item.
- [ ] Fix the G04 duplicate and the G01 "POC" tag.
- [ ] Fix tooltip z-index/clipping and tab spacing.

### Next (days)
- [ ] Adopt the IA in §3: Home → Project (Map, 1–6 stages, Evidence, Changes) → Guides → Settings.
- [ ] Merge Research studio and Workflow API into **Settings → Connections**. Stop sending new users to a credential form.
- [ ] Use one name for project identity (Project ID *or* slug) and ask for it once.
- [ ] Rename ⌘K to "Go to…", list the same names as the sidebar, and add actions.
- [ ] Add the type scale, 3 weights and radius tokens. Add Stylelint to enforce them.
- [ ] Build `PageHeader`, `Status`, `Tabs`, `Dropzone` and `EmptyState` components and use them on every page.

### Later (weeks)
- [ ] Design the **Learn → Frame** loop: live feedback creates a new iteration that carries forward evidence and changed hypotheses (surface Change propagation here).
- [ ] Multi-project Home with "Up next across projects".
- [ ] Accessibility pass: link names, landmarks, `aria-current`, contrast on muted states.
- [ ] Replace phase-page "Implementation specifications" with user-facing "What this stage produces" content.
