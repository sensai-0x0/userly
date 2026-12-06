---
id: USERLY-UNIFIED-RELEASE
title: Userly redesign release notes (U0–U8)
status: release candidate
updated: 2026-12-07
branch: feat/redesign-frontend
---

# Userly redesign release notes

The workbench is now a research environment organised around one study and its learning loop: frame a decision, research it, trace what is known, and carry it into engineering and outcomes. Everything ran against the local app with synthetic data. No participant data, live provider or model was used.

## What changed for people using Userly

| Area | Before | Now |
| --- | --- | --- |
| Navigation | Three audiences in one menu, the phase model shown five ways, developer pages beside research | Home, Studio, Knowledge and Product impact, then Library and Settings. One lifecycle: Frame, Discover, Validate, Test, Build, Learn. Developer reference sits under Settings |
| Starting | Studio opened on a bearer-credential form | Studio is the study brief: objective, one next action, at most three decision-critical questions, and in-place editing. No credential on the research path |
| State | Two status systems, and polling stopped for good after one error | One state vocabulary for steps and stages, lifecycle steps that expand in place, and reconnection with backoff and an honest status |
| Artifacts | A select box and raw Markdown | A searchable library with versions, changed-input provenance, four depths, plan and evidence kept apart, and consent where it matters |
| Map | A board of steps | An intelligence map: impact of a step, an outline alternative, gaps, contradictions, assumptions versus evidence, and what changed |
| Impact | Change propagation only | A trace from intent to measured outcome, with unsupported and unrecorded links marked, and a loop back into research |
| Visual language | Warm off-white, about 20 font sizes, six weights, raw colours | Complementary grey and dark turquoise, a seven-step scale, three weights, and token-only colour, radius and layers, enforced by a test |

## Usability findings resolved

The review in `docs/claude-design.md` and walking the running app found the following. Each one is fixed and covered by a test.

- Search Escape left the dialog open.
- Duplicate `#G01` keys.
- A failed lazy chunk left a blank page.
- Map tracing faded text below AA.
- Accessible names did not match visible labels.
- Scroll regions were not focusable.
- The project was hidden on phones.
- A tooltip layer was missing.
- The next step was repeated three times.
- Six identical documentation links.
- Mislabelled pages ("Sensai reference", "Dual-harness plan", "POC" on G01).
- The study was named twice ("Project ID" and "Project slug").
- Two duplicate connect forms.
- An inspector off-screen on phones.
- A map toolbar that shifted under the pointer and swallowed clicks.
- Route and panel fades caught text mid-animation.
- A duplicated zod copy inflated the main bundle by 35%.

## Regression evidence

| Check | Baseline (U0) | Release candidate |
| --- | --- | --- |
| Unit tests (`bun run test`, Node 24.7) | 70 passed | 107 passed |
| Browser tests (Playwright, Chrome) | 18 passed | 29 passed, 1 skipped (audit capture, opt-in) |
| Serious axe findings in captured routes | Every route (contrast, name mismatch) | None in the U2 capture; axe-clean assertions in the Studio, artifacts, map, impact and journey specs |
| Horizontal overflow at 390px | None | None (journey spec checks every primary area) |
| Main bundle | 353 kB (109 kB gzip) | 373 kB (115 kB gzip). New views are lazy-loaded |
| Legacy deep links | — | All 28 resolve and are replaced in place (`tests/routes.test.ts`) |

Release journeys in `tests/browser/journeys.spec.ts` cover three roles:

- **Founder:** keyboard path from a blank workbench to a framed study and its trace.
- **Researcher:** drafts, consent, a contradiction, then a new version that resolves it.
- **Engineer:** pinned code, where the change lands, and confirmation that credentials never reach browser storage.

A fourth journey checks every primary area at phone width.

## Remaining risks and gaps

- **No evidence, approval, delivery or outcome data.** The research service has no browser client. Product impact and the map mark these links *Unsupported* or *Not recorded* rather than infer them.
- **One browser project.** Multi-project Home needs a storage migration contract.
- **No live model.** Studio guidance is deterministic. Documentation stages run on templates.
- **Evidence captures stopped after U2,** at the owner's request. Later phases are verified by tests and by walking the running app.
- **Bundle growth of 5%** from the shell, search and area pages.

## Rollback

- Every legacy hash still resolves, so reverting the branch leaves bookmarks working.
- Browser drafts use the unchanged `product-researcher.project.v1` storage format, so drafts saved by this release load in the previous release.
- The backend, API, workflow contracts and gate logic are untouched. The only server-adjacent change is a client-side reconnection loop.
- To roll back, revert the merge commit. No data migration is needed.
