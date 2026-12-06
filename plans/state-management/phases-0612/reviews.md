---
id: SM-REVIEWS-0612
title: Independent reviews recorded for phases 1, 7, 8 and 9
recorded: 2026-12-06
---

# Independent reviews

## 1. Contract, code and security review (phase 1 exit, phase 8.6 and phase 9.3)

A read-only reviewer that did not see the implementer's reasoning examined these modules:

- the contracts: `execution.ts`, `exceptions.ts`, `lifecycle.ts`, `documents.ts`, `context.ts`, `behaviour.ts`, `instructions.ts`, `stage-http-contracts.ts`
- the reducer
- the server stage modules
- the studio client

**Timing.** The review ran after phases 2–6, not at the end of phase 1. It therefore covered the contracts together with their use.

**Found:**

| Severity | Count |
| --- | --- |
| Critical | 0 |
| High | 2 |
| Medium | 3 |
| Low | 5 |

The reviewer confirmed the contract-level properties:

- the eight primary transitions
- reason legality
- holds are never ERROR in the catalogue
- input fencing in `fence()`
- idempotency digests bound to the actor
- project scoping of every store key

| Finding | Fix | Test |
| --- | --- | --- |
| H1: conflict resolution bypassed stage state and accepted any revision | It now holds with `RUN_ACTIVE` or `REOPEN_REQUIRED`, accepts only a pending conflict copy or its canonical revision, and invalidates dependants | `review fixes: conflicts need an open stage…` |
| H2: a hold during a run (`REVISION_CONFLICT`) became `ERROR/UNEXPECTED_ERROR` | `#fail` now stops cleanly. The run is marked `superseded` and the stage returns to `INACTIVE/CANCELLED` with its checkpoint kept | `review fix: a document change during a run stops it cleanly…` |
| M1: no downstream invalidation on edit, resolve or complete | `invalidationWrites` runs in all three batches | `review fixes…` (discovery becomes STALE after an upstream edit) |
| M2: regenerate runs were not bound until the run claimed them | `BEGIN_GENERATION` now claims the run in the command batch | `review fixes…` (edit or regenerate during a run returns 409, and cancel aborts the provider) |
| M3: a losing concurrent edit could be lost | On a store conflict the edit is kept as a `conflict_copy` | Covered by the conflict path in the EV-SM-11/12 test |
| L1: in-flight map cleanup could drop a relaunched run | Entries are deleted by identity | — |
| L2: a cancel race could overwrite the run record | Terminal runs are never overwritten | — |
| L3: approval had no compare-and-swap | Fixed. Both stores refuse an approval unless its revision is still the canonical one at write time. | Stage store conformance test (memory and SQLite) |
| L4–L5 | **Open:** snapshot growth and retry operation choice. Neither affects correctness. | — |

## 2. Design and accessibility review (phase 7 exit)

The `frontend-design-auditor` reviewed `src/components/workspace/*` and the studio styles from source, without a browser.

**Done well:**

- pure view-model functions, with announcements only on stage, state or reason changes
- polling only while ACTIVE
- the conflict resolver keeps both versions
- no fake progress or confidence scores
- badges always carry text
- the credential is held only in memory
- the studio reuses the workbench design tokens

**Findings:**

| Finding | Outcome |
| --- | --- |
| H1: two polite live regions (export notice and state changes) | Fixed. The export no longer announces, so the studio has one state-change region. |
| H2: assertive `alert` for background errors competed with the state announcement | Fixed. The workspace error is now `role="status"`. The `alert` role stays only on failed user actions. |
| H3: focus was lost after actions and stage changes | Fixed. Focus moves to the state heading (`tabIndex=-1`, visible focus ring) after each action and stage change. |
| H4: permanent Edit and Regenerate buttons on every section, and `aria-label` overriding the visible name | Fixed. They are now quiet text buttons that keep their visible names and are described by the section title. A hover-only fade was tried and **rejected by axe (colour contrast)**, so the buttons stay at full contrast. |
| M5: focus is not moved to a failed action's error | Fixed. The error message receives focus. |
| M6: origin label is small, and the current stage is shown by colour only | Fixed. The label is now 0.75rem, and the current stage label is bold and underlined. |
| M10: the main column gets narrow between 900 and 1080px | Fixed. The layout is a single column at 1080px and below. |
| M7: placement of the reduced-motion rule | No change needed. The pulse already has text status next to it, and the new styles add no motion. |
| M8: side-column density | Fixed. The inspector and activity panels are in one "Context, evidence and activity" disclosure, collapsed by default. |
| M9: the ACTIVE view does not show what the collaborator is using | Fixed. It now shows the last recorded run step, whether drafting uses templates or a provider, the project facts in use, and what the user can still change. |
| L16: the badge is announced twice | Fixed. `aria-describedby` was removed because the badge is already in the link name. |
| L11–L15: polish items | **Open**. |

**Verification after the fixes:**

- `bun run typecheck`
- 64 node tests
- 16 Playwright tests, including axe checks on the connect form, the finished Ideation view and the six-stage run
