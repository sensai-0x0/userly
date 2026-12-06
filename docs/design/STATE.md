---
id: USERLY-REDESIGN-STATE
title: Redesign state and future work
updated: 2026-12-07
plan: docs/design/userly-unified/README.md
branch: feat/redesign
---

# Redesign state and future work

Updated at the end of every phase of the [unified plan](userly-unified/README.md). Each entry records what is true in the running application now, how it was verified, and what remains. Evidence lives in [`userly-redesign/evidence/`](userly-redesign/evidence/).

## Phase status

| Phase | Status | Commit | Record |
| --- | --- | --- | --- |
| U0 Audit, stabilise and baseline | Done | `c816e24` | [audit](userly-redesign/audit.md) |
| U1 Application shell and navigation | Done | `ae3097b` | [u1-shell](userly-unified/u1-shell.md) |
| U2 Visual and interaction language | Done | see git log | [design guide](../design.md) §3, §4 |
| U3 Intelligent Studio and intake | In progress | — | — |
| U4 Lifecycle and motion | Not started | — | — |
| U5 Living artifacts and research operations | Not started | — | — |
| U6 Intelligence map | Not started | — | — |
| U7 Insights and engineering feedback loop | Not started | — | — |
| U8 Evaluate and release | Not started | — | — |

## Current state (after U2)

**Navigation.** Four work areas (Home, Studio, Knowledge, Product impact) and two support areas (Library, Settings). Every legacy hash redirects in place, unknown hashes show *Page not found*, and the project switcher and search are present in every view at every width.

**Studio.** The workspace shows the study as one lifecycle (Frame, Discover, Validate, Test, Build, Learn) with one next action. Framing, codebase and drafts are tabs. Documentation stages sit behind a disclosure and still open on a credential form when no workflow session exists.

**Knowledge.** Intelligence map (the former project map, renamed only), evidence graph, evidence checks, and research activities grouped by purpose and marked *Not connected*.

**Product impact.** Change propagation only.

**Library and Settings.** Library holds research methods and phase guides. Settings holds the workflow service, research integrations, and a collapsed developer reference (engineering plan, evaluations, research engine notes).

**Visual language.** Complementary grey (`#E7EBEA` canvas, `#DDE3E1` sidebar, `#F9FAF9` artifacts) with the `#0F5A58` dark turquoise accent. A seven-step type scale, three weights, and radius and layer tokens are enforced by `tests/design-tokens.test.ts`, which fails on any raw colour, size, weight, radius or layer outside `tokens.css`. Badges are neutral, so turquoise means only "primary", "current" or "link". Every page has one heading pattern (title plus a one-line description), and secondary tabs are underlined so they never compete with the area tabs. Persistent chrome moves in without fading text. `docs/design.md` describes the unified tokens, shell and routes, and records drift D1–D5, D8 and D9 as resolved.

**Verification at U2.** 85 unit tests, typecheck and build passed. The browser suite passed 18 of 18. The U2 capture covered 48 route and viewport pairs with no serious axe findings and no overflow at 390px (`userly-redesign/evidence/u2/`).

## Known gaps (cannot be built honestly yet)

| Gap | Why | Owner |
| --- | --- | --- |
| Research activities cannot run | The research service (`api/`) has no browser client, and it is being refactored under ADR 0004 in another session | Research API |
| No outcome data | Nothing records whether a change shipped or was measured, so outcome states will show *Not recorded* | Backend |
| One browser project | Switching between several draft projects needs a storage migration contract | Workflow contracts |
| No live model | No provider is bundled; documentation stages run on deterministic templates | Approval needed for `@anthropic-ai/sdk` |
| Research intake is still one long form | U3 makes the Studio brief the main path; the full form stays for completeness | U3 |
| Credential entry by hand | There is no sign-in flow; session tokens are held in memory | Backend |

## Future work

1. **U3.** Studio reuses known context before asking, shows objective, known facts, uncertainty and next action, and moves the credential form out of the research path. Resolve "Project ID" versus "Project slug".
2. **U4.** One state experience for INACTIVE, ACTIVE, FINISHED and ERROR across browser steps and studio stages, plus reconnection when polling fails.
3. **U5.** Drafts become readable, versioned artifacts with provenance and glance, explore, inspect and technical levels.
4. **U6.** The intelligence map reveals gaps, contradictions and changes, with a non-graph alternative.
5. **U7.** Trace a finding through evidence, decision and outcome. Close the Learn → Frame loop.
6. **U8.** End-to-end journeys for founder, researcher and engineer; baseline versus final comparison; release notes.
