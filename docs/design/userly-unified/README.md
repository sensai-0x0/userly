---
id: USERLY-UNIFIED-REDESIGN
title: Userly unified redesign plan
status: current
updated: 2026-12-07
supersedes_for_execution:
  - docs/design/userly-redesign/README.md (phases 1–6)
  - docs/design/userly-ai-native/README.md (phases 0–8)
---

# Userly unified redesign plan

Two briefs describe the same redesign: [userly-redesign](../userly-redesign/README.md) (7 phases) and [userly-ai-native](../userly-ai-native/README.md) (9 phases, from the Navigation & Design System Review of 7 Dec 2026). This plan merges them into one sequence so the work is executed once. Both source folders stay unchanged as the record of what was asked. Phase 0 of the redesign brief is complete and its [audit](../userly-redesign/audit.md) remains the baseline for both.

Phase numbers describe engineering order, not the research lifecycle.

## 1. Comparison

| Topic | userly-redesign | userly-ai-native | Unified decision |
| --- | --- | --- | --- |
| Phase 0 | Audit, capability map, baseline evidence | Stabilise: duplicate `#G01` keys, deep-link failures, overlay clipping, inconsistent labels, access gates; baseline and regression tests | Both. The audit is done. The stabilisation fixes land with the shell (U1) because they live in the code being replaced, and each has a regression test |
| Primary areas | Home, Studio, Research, Insights, Product impact | Home, Studio, Knowledge, Product impact | **Home, Studio, Knowledge, Product impact.** Four areas are calmer than five. Doing research happens in Studio. Everything learned (map, evidence, checks, activities) lives in Knowledge |
| Secondary areas | Library (methodology, archives); Settings (integrations, API, monitoring) | Technical documentation and credentials in restricted Settings | **Library** holds research methodology and phase guides only. **Settings** holds the workflow service (credentials), integrations, and a separated *Developer reference* group (engineering plan, evaluations) |
| Persistent chrome | Project switching, unified search | Persistent project switcher and search | Same. Both stay in every view |
| Palette | Cool grey `#E5E9E8` (proposed), restrained turquoise | Grey `#E7EBEA`, sidebar `#DDE3E1`, artifact `#F9FAF9`, teal `#0F5A58` | **The ai-native values**, which are specific and keep the existing accent token. Contrast is recorded in §4 |
| Visual language | Inside phase 1 | Its own phase (typography, spacing, semantic states, focus, overlays, density) | Its own phase (U2), so the shell lands first and the language is applied once to every destination |
| Lifecycle (user-facing) | Understand, Discover, Validate, Improve, Learn | Frame, Discover, Validate, Test, Build, Learn | **Frame, Discover, Validate, Test, Build, Learn.** Six steps map one-to-one onto the six studio stages without changing any contract (§3) |
| Studio | Conversation, focused artifacts, inspectors; reuse known context; objective, facts, uncertainty, next action | Adaptive conversation, artifact and evidence views; selection-aware help; direct editing; decision-critical questions only | Union of both. No unrestricted chatbot: the collaborator has a role, an objective and an output |
| States and motion | INACTIVE, ACTIVE, FINISHED, ERROR; reduced motion; interruption, cancellation, reconnection; never invent progress | Same four states; animate real state changes and artifact emergence | Union. Reconnection is required because polling currently stops forever on the first error (audit U6) |
| Artifacts | Plans, personas, guides, journeys, evidence: interactive, editable where authorised, version-aware, searchable; glance, explore, inspect and technical levels; consent and provenance | Plans, personas, surveys, interviews, findings, decisions: persistent, editable; evidence separate from interpretation; provenance, revisions, approval | Union, with the four depth levels |
| Map | — | Promote the project map into an explorable *intelligence map* with gaps, contradictions, changes and a non-graph alternative | Adopted as its own phase (U6) |
| Engineering loop | Findings → evidence, assumptions, journeys, requirements, changes; proposed → measured; association versus causation | Evidence → findings → decisions → delivery → measured outcomes; iteration history; approval for external actions | Union. Outcome states with no data source are shown as *Not recorded*, never inferred |
| Release | Founder, researcher and engineer journeys; baseline comparison; remove obsolete UI after verification | Live-browser journeys, responsive, accessibility, performance, recovery, permissions, provenance; baseline versus final screenshots | Union |

## 2. Information architecture

| Area | Views | Holds |
| --- | --- | --- |
| Home | — | Where the study stands, the one next action, recent artifacts |
| Studio | Workspace (default), Frame, Codebase, Artifacts, six documentation stages | Framing the study, pinning code, drafting artifacts, documentation stages |
| Knowledge | Intelligence map (default), Evidence graph, Evidence checks, Research activities | What is known, how it connects, what is uncertain |
| Product impact | Change propagation (default), later Decisions and outcomes | Decisions carried into engineering and measured outcomes |
| Library | Index, phase guides, methodology | How research is done here |
| Settings | Index, Workflow service, Research integrations, Developer reference (engineering plan, evaluations) | Connections, credentials and developer material |

### Unified capability map

Supersedes the destination column of [audit §5](../userly-redesign/audit.md#5-capability-map). Every legacy hash keeps resolving and is replaced in place. Hashes introduced during the first pass of U1 (`#research/*`, `#insights/*`, `#library/plan`, `#library/evaluations`) were never released but are still redirected.

| Legacy hash | Destination |
| --- | --- |
| `#overview` | `#home` |
| `#project/intake` | `#studio/frame` |
| `#project/repository` | `#studio/codebase` |
| `#project/drafts[/kind]` | `#studio/artifacts[/kind]` |
| `#studio/<stage>` | `#studio/<stage>` (unchanged) |
| `#map` | `#knowledge` |
| `#project/graph` | `#knowledge/evidence` |
| `#project/validate` | `#knowledge/checks` |
| `#project/propagate` | `#impact` |
| `#G01`–`#G05` | `#library/G01`–`#library/G05` |
| `#methodology[/…]` | `#library/methodology[/…]` |
| `#plan[/…]` | `#settings/plan[/…]` |
| `#evaluations[/…]` | `#settings/evaluations[/…]` |
| `#runtime[/…]` | `#settings/workflow[/…]` |
| unknown | *Page not found* with a way home and to search |

## 3. Lifecycle mapping

User-facing names map onto existing identifiers. No contract, phase ID or gate ID changes.

| Lifecycle | Studio stage | Workflow phases | Gate | Browser project steps |
| --- | --- | --- | --- | --- |
| Frame | `ideation` | `ideation`, `context` | G01 | Frame the study, Pin the codebase, Map the journey |
| Discover | `discovery` | `survey` | G02 | Survey guide |
| Validate | `pmf` | `pmf` | G03 | PMF experiment |
| Test | `usability` | `usability`, `synthesis` | G04 | Usability protocol |
| Build | `poc` | `design`, `development` | G04 | Decision memo, Delivery issue |
| Learn | `deployment` | `deployment`, `live` | G05 | Live UX |

The studio's own stage order (POC before Usability) is a contract and stays. The lifecycle view orders by the user-facing sequence and shows the stage ID as secondary metadata.

## 4. Visual tokens

| Token | Light | Dark | Notes |
| --- | --- | --- | --- |
| `--canvas` | `#DFE4E3` | `#101514` | Page background |
| `--rail` | `#D5DCDA` | `#18201F` | Sidebar |
| `--surface` | `#F9FAF9` | `#1E2725` | Artifacts, cards, dialogs |
| `--accent` | `#0F5A58` | `#72C9C1` | The only identity colour |
| `--sand` / `--sand-soft` | `#D9CFBC` / `#F0E9DD` | `#17130E` / `#221D16` | The third, paper-like surface tone; never a status |
| `--muted` | `#4C5856` | `#9AA8A4` | 5.31:1 on the sidebar, 5.76:1 on the canvas, 7.07:1 on artifacts in light; 6.73 / 7.47 / 6.20 in dark |
| `--line-input` | `#76827F` | `#7B8985` | 3.81:1 light, 4.20:1 dark on artifacts (WCAG 1.4.11) |

`--accent` reaches 6.23:1 on the canvas, 5.75:1 on the sidebar and 7.65:1 on artifacts in light, and 9.51 / 8.57 / 7.90 in dark. Semantic pairs are tuned per theme to keep AA. Dark values override the same names under `:root[data-theme="dark"]`; the preference is System, Light or Dark and is stored under `userly.theme.v1`.

## 5. Phases

| # | Phase | From | Acceptance gate |
| --- | --- | --- | --- |
| U0 | Audit, stabilise and baseline | R0, A0 | Done: [audit](../userly-redesign/audit.md), baseline evidence, 18 browser and 70 unit tests passing |
| U1 | Application shell and navigation | R1, A1 (+ A0 fixes) | Every old destination has an accessible replacement. A new user can begin research without meeting developer configuration. Duplicate keys, deep links and unknown routes are tested |
| U2 | Visual and interaction language | R1, A2 | Every destination uses the tokens. No serious axe findings. Focus, overlays and responsive layouts pass review |
| U3 | Intelligent Studio and intake | R2, A3 | A nontechnical user can frame, refine, start or resume a study without disconnected navigation or implementation documentation |
| U4 | Lifecycle and motion | R3, A4 | All four states and recovery paths are tested. Progress, blockers and next actions are understandable without logs. Reduced-motion users keep equivalent function |
| U5 | Living artifacts and research operations | R4, A5 | Users can inspect, refine and trace artifacts to evidence without losing context. Provenance, revisions and consent stay visible |
| U6 | Intelligence map | A6 | Nontechnical users can understand impact and investigate uncertainty, with a non-graph alternative |
| U7 | Insights and engineering feedback loop | R5, A7 | A finding traces to evidence, a decision and an outcome. Unsupported links are marked |
| U8 | Evaluate and release | R6, A8 | Required tests pass. No unresolved critical regressions. Baseline and final evidence compared. Limitations disclosed |

Each phase is committed on `feat/redesign` when its gate passes. Evidence for each phase goes in `docs/design/userly-redesign/evidence/<phase>/`, and observations go in the build log.

## 6. Rules carried from both briefs

- Inspect the running application before and after each phase. Use synthetic data only.
- Preserve contracts, research governance, tenant isolation and evidence integrity. Keep browser drafts separate from authoritative records.
- Do not fabricate capabilities, progress, approvals or outcomes. Name every gap.
- Low information density, high interaction depth, motion only for real state changes.
- Technical architecture is never the primary experience.
