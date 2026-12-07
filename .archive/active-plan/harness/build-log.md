# Shared development log

Initial state: v0.3 specification; no runtime implementation, integration installation or installed-Codex/Claude hook smoke test has been verified. This log is shared by both harnesses; never record participant data, credentials or raw transcripts.

Append compact records, not conversation summaries:

- Date / agent / slice ID(s):
- Status: planned | in-progress | verified | blocked (verified requires observed acceptance evidence)
- Target paths and prerequisite evidence:
- Tests / exact command / result (or not run + reason):
- Decisions and approval reference (if applicable):
- Blocker / next action:

Do not mark a phase complete because a coding task passed. Runtime research checkpoint status remains in the product gate/evidence system once implemented.

## 2026-12-05 / Codex / Workspace consolidation and React baseline

- Status: workspace slice verified below. Related specs are UI_PACKAGES, MAP and ROOT. GRAPH_VIEW, GRAPH_PAGE and research gate runtime are outside this slice because their API, data and policy prerequisites are still specifications.
- Scope: preserve and deduplicate seven supplied ZIPs, adopt the validated v0.4 planning bundle, update both AGENTS files, and implement the local phase and implementation-spec explorer from the root.
- Target paths: `plans/`, `.archive/`, workspace instructions, root npm configuration and `src/`. Exit checks cover archive integrity, three plan validators, application tests, type checking, production build and a local browser smoke.
- Baseline: the initial root had no Git metadata and no validator scripts or React source. The unpacked v0.4 copy passed both specification validators and the 45-contract eval catalog validator. The validation pack contains a separate offline Python fixture, so its results do not establish React or research readiness.

### Evaluation scope added

- Use RULE-01, RULE-02, RULE-03, RULE-04, RULE-05 and RULE-06 for the workspace slice. Add WORKSPACE_UI and WORKSPACE_EVAL contracts and runnable browser cases in a separate WORKSPACE suite.
- Acceptance covers deep-linked phase navigation, manifest search and acceptance details, evaluation discovery with readiness labels, and the local read-only production bundle. Keep the 45 upstream evaluation oracles unchanged and keep research promotion outside engineering reports.

### Verified results

- Archive verification compared every unpacked file with its ZIP bytes across seven archive paths (965 file entries, including the Sensai alias). The archive's offline evidence-handoff reference passed all 17 tests with `python3 -m unittest discover -s tests -v` from its `poc/evidence-handoff/` directory.
- `python3 plans/scripts/validate_spec.py` passed for 276 entries and 853 dependencies. `python3 plans/scripts/validate_codex.py` passed for 10 static skill definitions and the inactive examples. `python3 plans/scripts/run_evals.py --validate` validated 49 contracts. All 45 upstream case files and catalog entries matched the archived baseline. `python3 plans/scripts/test_eval_runner.py` passed 14 tests.
- With Node 24.7.0 on PATH, `npm ci --offline --no-audit --no-fund --logs-max=0` installed from the lockfile. `npm test` passed 3 tests and `npm run build` passed TypeScript checking and produced the Vite bundle. A local Vite development smoke verified HTTP 200 for the root and TSX entry and HTTP 403 for the archived ZIP URL.
- With Node 24.7.0 on PATH, `PLAYWRIGHT_CHANNEL=chrome python3 plans/scripts/run_evals.py --run --phase WORKSPACE` returned `PASS_SELECTED` for EV-WORKSPACE-01 through EV-WORKSPACE-04. The first direct browser run exposed a 200 app-shell response for an absent archive URL. Vite was switched to MPA serving so the hash-routed app preserves HTTP 404 for absent assets. The selected evaluations passed on the subsequent production preview.
- `python3 plans/scripts/run_evals.py --run --phase G02` returned `NOT_PASS` with five `NOT_IMPLEMENTED` cases and one `HOLD_REVIEW`, as expected at the current readiness. Native installed-harness smoke checks and real research execution remain pending.

## 2026-12-05 / Codex / Functional project workspace

- Status: local project workspace and Codex package verified below. No new archive was found under `plans/`. The active v0.4 manifest and previously verified React workspace provided the baseline.
- Scope: local project brief, read-only pinned public GitHub metadata or an explicitly labelled offline fixture, revision history, accessible Cytoscape evidence graph, deterministic research and handoff drafts, and engineering evaluations. Adopt a browser-local metadata store for this slice. The production database and authenticated approval/participant runtime are separate contracts.
- Related IDs: WORKSPACE_UI, WORKSPACE_EVAL, MAP, GATE_POLICY, GITHUB, SNAPSHOT, GRAPH_VIEW, REFRESH, SURVEY_DESIGN, HYPOTHESES, PROTOCOL, MEMO, ISSUE_DRAFT. Apply RULE-01 through RULE-06.
- Target paths: root `src/research/`, React navigation and styles, root tests, and corresponding planning/evaluation entries. Use mocked transport only at the external GitHub HTTP boundary. Real participant data, credentials, publication, write-back, and live capture are outside this local implementation.

### Sensai integration and verified results

- Reused the supplied plugin's intake, typed method catalogue, sampling, and evidence checks. The app exposes its original docs and exports compatible intake JSON. WORKSPACE_CODEX_PACKAGE adds a separate skills-only local marketplace package with the same engine, unchanged source docs and frozen fixtures. The supplied nested checkout retains its existing changes.
- All seven original ZIPs and unpacked trees still match. `python3 plans/scripts/validate_spec.py` passed for 283 entries and 872 links. `python3 plans/scripts/validate_codex.py` passed for 10 static skill definitions. `python3 plans/scripts/run_evals.py --validate` validated 53 contracts, and `python3 plans/scripts/test_eval_runner.py` passed 14 tests.
- With Node 24.7.0, `npm ci --offline --no-audit --no-fund --logs-max=0` installed 154 packages, `npm run build` passed type checking and bundling, and `npm test` passed three unit tests. `PLAYWRIGHT_CHANNEL=chrome npm run test:browser` passed eight cases against the production build. `PLAYWRIGHT_CHANNEL=chrome python3 plans/scripts/run_evals.py --run --phase WORKSPACE` independently returned eight case passes and `PASS_SELECTED`. GitHub requests were tested with controlled responses at the HTTP boundary. Desktop intake and mobile reference rendered in a Chrome development smoke check.
- `npm run build:plugin` succeeded using Bun 1.3.14. `bun plugin/codex/runtime/cli/eval.js --cards <temporary-dir>` passed 2/2 golden cases, rejected 2/2 seeded cases and reported 100% citation validity. Codex 0.174.0 listed `sensai-ux-research@sensai-local` as available using temporary CLI marketplace overrides. User-level settings and native hooks were kept out of the smoke check.
- The supplied source's `bun test --coverage` run reported 338 passes and one failure in the legacy documentation contract, which expects the removed `agents/` directory. The source metadata, CLI and fixtures were reused without changing that checkout. Formal research execution, participant capture, and external writes remain gated by separate implementation and human approval.

## 2026-12-05 / Codex / v0.4 archive reference

- Plan: extract the ZIP into its named directory, compare it with the archived baseline and active plans, and expose the shared phase map, gates, build order, decisions, harness guidance, eval loop and manifest dependencies in the React app. Related IDs: MAP, GATE_POLICY, OPEN, EVAL_LOOP, WORKSPACE_UI. Verify navigation and a policy dependency in a new WORKSPACE case.
- Baseline: all 277 archive files are represented in the active plans. Thirteen active files contain local updates. The source archive SHA-256 matches the earlier archived copy.

## 2026-12-05 / Codex / Claude Code handoff for Product Researcher intake

- Status: local import, plugin discovery and engineering fixtures verified. Scope `WORKSPACE_PROJECT` and `EV-WORKSPACE-05`. Prerequisites were the workbench's typed `context.json` export and the installed SensAI research engine. Apply RULE-01 through RULE-06. Phase execution, finalisation and publication require the shared gate runtime and scoped approval.
- Implemented in `/Users/nullzero/.claude/plugins/sensai-ux` at observed checkout `4183b9c`. The intake command imports a confirmed de-identified export into a new local project using the existing context schema, and refuses to replace existing projects. Independent engineering review identified privacy, literal path handling, path substitution and rollback issues that were addressed with command changes and regression tests. The concurrent checkout restored the standard `agents/` directory. Claude Code discovers both research agents there.
- `bun run typecheck` passed. `bun test` passed 365 tests, including the subprocess hook test and import coverage for shell-special filenames, symlinks, a directory swap, a failed write and retry, and intake checkpoint and method selection. `bun run eval --cards /tmp/sensai-plugin-fqdlfv36-final-cards` passed 2/2 golden fixtures, rejected 2/2 seeded fixtures and reported 100% citation validity. Bun 1.4.5 was installed in the user-local bin directory after checking the npm package integrity.
- `/opt/homebrew/bin/claude plugin validate .` listed the start command, four skills, two agents and three existing hooks. It passed with warnings about root context loading and the catalog icon. An authenticated Claude session and native hook firing inside a session were not exercised. `bun run verify` exited at the existing coverage check despite 365 passing tests and 98.61% aggregate line coverage. The unchanged baseline also exited 1 at `bun test --coverage`, with 353 passing tests.
- `python3 .archive/active-plan/scripts/validate_spec.py`, `python3 .archive/active-plan/scripts/validate_codex.py` and `python3 .archive/active-plan/scripts/run_evals.py --validate` passed with the Homebrew Python. `PLAYWRIGHT_CHANNEL=chrome ./node_modules/.bin/playwright test -g test_workspace_05` passed directly. The catalog runner reported `ERROR` for the selected case, and that result is recorded separately from the direct browser check.
- Follow-up: the existing local review record identifies the artifact by name. A `reviewed` checkpoint is not proof of approval for a particular revision or a Product Researcher phase. No research phase was advanced.

## 2026-12-05 / Codex / Deterministic research workflow API

- Scope: review existing browser intake and phase limits. Add a versioned local workflow, typed contracts, API and SQLite journal, and inspectable phase handoffs in React. Related specs GATE_POLICY, GATES, RUNNER, PROVENANCE, ARTIFACT_SCHEMA, APPROVAL_SCHEMA, CONSENT, REFRESH and MODEL_PORT. Apply RULE-01 through RULE-06.
- D08 local implementation choice: shared TypeScript/Zod contracts and Node 24 SQLite keep frontend and server schema on one source and require no hosted service. This slice does not choose production storage or deployment. D06 remains off by default. A local model port receives only generated, field-free workflow context and cannot write or approve.
- Verify the actual HTTP workflow, denied transitions, audit/retry/refresh semantics, project isolation, consent and model separation against synthetic data. No live research, survey publication, repository writes or model calls against real inputs.

## 2026-12-06 / Codex / Userly backend baseline

- Status is verified for the source merge, workbench regressions and in-process runner smoke test. The local end-to-end research milestone remains open. Relevant contract IDs are `WORKSPACE_PROJECT`, `APP_API`, `RUNNER`, `GATES`, `RESEARCH_SCHEMA`, `ARTIFACT_SCHEMA`, `PROVENANCE` and `TEST_POC`.
- Copied the application and the reusable Sensai engine. [ADR 0002](../../../docs/adr/0002-userly-backend-baseline.md) records scope and source revisions. The contract catalog exports workflow state and both schema families from code. Held the existing research and approval boundaries.
- Node 24 `npm ci --offline --no-audit --no-fund --cache <writable-offline-cache>` installed 155 packages. `npm test` passed 5 tests. `npm run --silent contracts` produced valid JSON. A strict no-emit TypeScript check passed for the server, workflow and smoke test using the locally available Node types. `PLAYWRIGHT_CHANNEL=chrome npm run test:browser` built the app and passed 10 tests.
- Bun 1.4.5 `bun run verify` from `packages/research-engine/` passed typecheck and 260 tests. Coverage was 99.55% of lines and 100% of functions. The engine's installed dependencies were taken from the upstream checkout after the frozen offline install found missing cache entries.
- `python3 .archive/active-plan/scripts/validate_spec.py`, `validate_codex.py`, `run_evals.py --validate` and `test_eval_runner.py` passed with Python 3.11. The outputs covered 287 manifest entries, 884 dependency links, 55 eval contracts and 14 runner tests. The G00–G04 runtime catalog selection reported 31 `NOT_IMPLEMENTED` and 3 `HOLD_REVIEW`.
- The [project state](../../../plans/STATE.md) and [H/M/L triage](../../../plans/GAPS.md) record the next slice and its acceptance criteria. Start with one local runner transport and an authorised G01 fixture path.

## 2026-12-06 / Codex / Userly research workspace and HTTP v1

- Reviewed the project tools, all five research guides, methodology, plan and contract explorer, evaluations, and the existing workflow runner. The overview now shows the next local research action. The shell keeps tool views distinct and preserves shareable hash routes. Keyboard search, focus management, readable labels and states, browser notifications, responsive layout and graph alternatives were guided by W3C WCAG 2.2 and progressive disclosure guidance from Nielsen Norman Group.
- Implemented WORKSPACE_UI, WORKSPACE_RUNTIME and USERLY_HTTP integration. Scoped SQLite queries transform project status, phase actions, artifact lineage and history into metadata projections. Synthetic fixture execution uses the existing runner. Browser drafts keep their v1 storage and evidence checks remain in the active tab. Repository verification and evidence integration remain open for actual research.
- Direct production Playwright run passed all 12 browser checks, including the 10 archived workspace cases and two navigation regressions. The separate archived runner initially reported eight PASS and two ERROR while the shared workflow contract was changing. Static validation passed for 289 entries, 888 dependency links, 10 Codex skills, 55 eval contracts and 14 runner unit tests.

## 2026-12-06 / Claude Code / Change propagation and human/agent presentation

- Scope: a change found at any workflow artifact can be pushed back to chosen upstream artifacts, then forward through dependants and the derived document corpus. Added `src/workflow/corpus.ts` (nine documents, tool map and token estimates), `src/workflow/propagation.ts` (lineage from `needs`, `tracks` and same-phase order; topological plan with same-tool grouping and first-order next-tool prediction) and `src/workflow/presentation.ts` (`human` | `agent` styles; agent output ends with one prompt per step and document). The UI view is `#project/propagate`, and the toggle choice is stored in `localStorage`.
- Boundaries: plans are advisory and are not persisted. Agent prompts pass inputs by reference, use `revise_artifact`, leave results for independent review and repeat the no-fabrication, provenance and untrusted-content rules. No workflow state, contract version or gate changed.
- Node 24.7 `node --test tests/*.test.ts` passed 19 tests. Line coverage was 100% for the three new modules. `npm run build` passed. `PLAYWRIGHT_CHANNEL=chrome playwright test` passed 13 cases.
- Follow-up: feed runner journal actions into `predictNextTool`, persist accepted plans as journal-linked records, and replace static token estimates with measured usage.

## 2026-12-06 / Claude Code / State-aware Research studio (phases 0–9, branch `feat/state-aware-workspace`)

- **Scope.** Implemented `plans/state-management/phases-0612/` from `base.md`. There are six documentation stages over the research phases. Each stage has four execution states with typed reasons and a pure reducer (`src/workflow/execution-reducer.ts`), a behaviour profile and document template (`src/workflow/stages/`), versioned context and documents, invalidation, and the exception catalogue. The server side has one dispatcher (`server/stage-executor.ts`), idempotent commands (`server/stage-service.ts`), versioned SQLite tables (`server/stage-sqlite-store.ts`) and the `/api/v1/projects/:id/{workspace,stages,context,runs,activity}` routes. The UI is `#studio`. ADR 0003 records the decisions D-1…D-7.
- **Boundaries.** The research contract `workflow-3`, the gates and the journal are unchanged. Documentation completion never sets research readiness, evidence or publication. Deployment is documentation only. No participant data was used. Adding a model provider (`@anthropic-ai/sdk`) was not permitted in this session, so generation uses deterministic templates. The model path was tested only with fake providers.
- **Observed results (Node 24.7).** `node --test tests/*.test.ts` passed 64 tests, with 97.65% line coverage overall. `npm run build` passed. `playwright test` passed 15 tests. Strict `tsc` over `server/`, `src/workflow/` and the new tests passed. `bun run contracts` exported. `validate_spec.py` passed (289 entries, 888 links). `run_evals.py --validate` passed (55 contracts).
- **Environment issues.** System Node 23.4 cannot load `.ts` tests. `packages/research-engine` `bun run verify` fails with `TS2688 bun-types` because the engine's dev dependencies are not installed in this worktree; this predates the work.
- **Review.** An independent read-only review found H1 (conflict resolution bypassed the stage's state), H2 (a hold mid-run became ERROR), M1–M3 (missing invalidation on edit/complete, unbound regenerate runs, a lost concurrent edit) and L1–L5. H1, H2, M1–M3, L1 and L2 were fixed and have regression tests. L3–L5 are open.

## 2026-12-06 / Claude Code / External research API facade

- Scope: implement `external_openapi.yaml` (33 operations) in `api/` as a standalone Bun package, with application-owned adapters for the 11 providers in `api/services/`. Upstream contracts were researched from official documentation on 2026-12-06. Details that could not be verified are listed in `api/README.md`.
- Stack: Hono with `@hono/zod-openapi` and zod 4, `bun:sqlite` repositories, and an in-process leased job queue. The official SDKs are used for Claude, Notion, Google Meet (`googleapis`), Brevo and Make. Tally, Attio, Cal.com, Koji, tl;dv and PostHog use fetch.
- Gates: consent purposes are checked when a job is accepted and again when it executes. Publication requires findings approved by a reviewer who did not author them. Phase steps are deterministic. Deletion redacts evidence immediately. Allow-lists map keys to upstream IDs. Forms and surveys are created as drafts. Participant contact details are encrypted with AES-256-GCM.
- Verification: `bun run typecheck` passed. `bun test` passed 57 tests, with 96.97% line and 92.29% function coverage, using fake providers and no network. `bun run contract:check` matched 33 paths against the spec. A smoke boot of `bun src/index.ts` passed. No live provider calls, real participants or research promotion took place.
- Recorded deviation: `receive_provider_webhook` treats `Idempotency-Key` as optional because upstream senders do not set it.

## 2026-12-06 / Claude Code / State-driven workbench shell and project map

- Reworked the workbench frontend so state decides what is on screen. A derived, read-only progress model (`src/research/progress.ts`) maps browser drafts to nine steps across six lanes (Context, Survey, PMF, Usability, Development, Live). The sidebar reveals tools as the study is framed. The header gains project context and a next-step cue. The home canvas shows either a welcome or the single next step with a mini map. A new `#map` route draws the lanes with measured dependency edges and upstream tracing. Drafted steps are labelled as awaiting evidence. No gate, approval or research status is inferred from them, and Live UX stays blocked as post-POC.
- Added shared tooltip, toast (with a next-step action), status glyph (shape and label, not colour alone) and stage strip components. Restyled on dark-teal and neutral-grey tokens split across `src/styles/`. Motion respects `prefers-reduced-motion`. No external font or network requests were added.
- `bun run typecheck` and `bun run build` passed. `bun test` passed 7 tests in `tests/planning.test.ts` and the new `tests/progress.test.ts`. Node 23.4 with `--experimental-strip-types --experimental-sqlite` passed the 5 workflow tests. `PLAYWRIGHT_CHANNEL=chrome bunx playwright test` passed all 14 browser checks: the 12 existing cases unchanged, plus two new project-flow cases.

## 2026-12-07 / Claude Code / Bun as the only package manager

- Checked parity before removing npm. `package-lock.json` and a fresh `bun.lock` resolved the same 155 packages at identical versions. The local engine `sensai-uiux` was v0.1.0 in both. Bun also locks 25 dev-only entries from the engine's own devDependencies: TypeScript 7 platform binaries, `bun-types` and `@types/node`. npm skips these for a `file:` dependency, and the workbench does not load them.
- Bun failed to install `file:packages/research-engine` (`FileNotFound: failed opening cache/package/version dir`). Changed the specifier to `file:./packages/research-engine`. Bun then installs a copied directory, matching the former `.npmrc` `install-links=true`. The engine `src/` matched the source. `src/tsconfig.json` now sets `"types": []`, so the hoisted `@types/node` cannot leak Node globals into the browser typecheck.
- Removed `package-lock.json` and `.npmrc`. Added `"packageManager": "bun@1.3.14"`. Switched the `build` script and the Playwright web server to `bun run`. Updated the README, CONTRACTS and eval guide commands. Node remains the runtime for `node --test` and the API because they need `node:sqlite`.
- Moved `currentSnapshot` and `draftKey` into `src/research/workspace-keys.ts`, which has no runtime imports, so `tests/progress.test.ts` runs under Node's test runner. Before this, the progress suite only passed under `bun test`.
- From a clean `bun install --frozen-lockfile`, `bun run build` and `bun run --silent contracts` passed. `bun run test` passed 12 of 12 under Node 23.4 with `--experimental-strip-types --experimental-sqlite`. `PLAYWRIGHT_CHANNEL=chrome bun run test:browser` passed 14 of 14.

## 2026-12-07 / Claude Code / Integrate worktree branches into develop

- Scope: brought `feat/state-aware-workspace` (already fast-forwarded), `worktree-api` (external research API) and `worktree-uiux` (state-driven shell and Bun migration) together on `develop`. The uncommitted work on the API and UI/UX worktrees was committed on its own branch first.
- Resolutions: the uiux shell and the `ui/` primitives were kept. The `propagate` tool and the `#studio` link were added to the navigation and search, and `propagate` was added to `ToolId` and to `visibleTools` once a study is framed. The `cycle` glyph moved to `ui/Icon.tsx`. The studio and propagation styles moved to `src/styles/studio.css`. Playwright keeps both web servers and builds with Bun. `package-lock.json` was removed and `bun.lock` was regenerated to include `@axe-core/playwright`.
- Observed results: `bun run typecheck` and `bun run build` passed. Under Node 24.7, `bun run test` passed 68 tests. With `PLAYWRIGHT_CHANNEL=chrome`, Playwright passed 18 of 18 cases. `bun run contracts` passed. In `api/`, the typecheck passed, `bun test` passed 57 tests, and `contract:check` matched 33 paths. No live providers or participant data were used.

## 2026-12-07 / Claude Code / Redesign phase 0: audit and baseline

- Scope: inventoried every route, capability, journey, state system and reusable component against `docs/design/userly-redesign/`. Recorded the capability map, gaps, decisions and migration plan in `docs/design/userly-redesign/audit.md`. No application code changed.
- Added `tests/browser/audit-capture.spec.ts`. It is skipped unless `USERLY_CAPTURE_DIR` is set, and records a screenshot, axe violations, cold-load time, DOM size and chrome control count for every legacy route at 1280px and 390px.
- Observed results (Node 24.7): `bun run test` passed 70. `bun run build` passed. `bun install` restored the missing `@axe-core/playwright`, after which `PLAYWRIGHT_CHANNEL=chrome bunx playwright test` passed 18 of 18. The capture recorded serious axe findings on every route (`color-contrast` on sidebar captions, `label-content-name-mismatch` on phase links and map nodes) and no horizontal overflow at 390px.

## 2026-12-07 / Claude Code / Redesign U1: application shell and navigation

- Scope: merged `docs/design/userly-redesign/` and `docs/design/userly-ai-native/` into `docs/design/userly-unified/README.md` (nine phases, U0–U8) and implemented U1. Four work areas (Home, Studio, Knowledge, Product impact) plus Library and Settings; `src/routes.ts` redirects every legacy hash in place; persistent project switcher; unified search; developer reference (engineering plan, evaluations, engine notes) under Settings; the Frame → Learn lifecycle replaces the duplicated phase models. Defects found by walking the running app on `localhost:5173` and by `docs/claude-design.md` are listed in `docs/design/userly-unified/u1-shell.md`.
- Evidence: `docs/design/userly-redesign/evidence/u1/` (48 captures: all legacy, interim and new routes at 1280px and 390px). Every legacy route resolved, nothing overflowed at 390px, and axe reported no serious findings apart from a top-bar pill measured mid-entrance, which did not reproduce on the running app at 300 ms or 1500 ms.

## 2026-12-07 / Claude Code / Redesign U2: visual and interaction language

- Scope: seven-step type scale, three weights, `--r-xs`/`--r-pill` radii and `--z-*` layer tokens applied across every stylesheet and enforced by `tests/design-tokens.test.ts`. Neutral badges, one page-heading pattern with a one-line description, underlined secondary tabs, transform-only entrances for persistent chrome, and matching titles ("Workflow service", "Documentation stages"). `docs/design.md` updated to the unified tokens, shell and routes.
- Observed results (Node 24.7): `bun run test` passed 85. `bun run build` passed. Playwright passed 18 of 18. The capture in `docs/design/userly-redesign/evidence/u2/` (48 route and viewport pairs) reported no axe violations and no horizontal overflow at 390px.

## 2026-12-07 / Claude Code / Redesign U3: intelligent Studio and intake

- Scope: the Studio workspace is now the study brief (`src/research/study-brief.ts`, `src/components/StudyWorkspace.tsx`): objective, next action with at most three decision-critical questions, known facts and relevant unknowns, a selection-aware inspector with in-place editing, and hypotheses shown as untested assumptions. The two duplicate connect forms became one (`StudioConnect`), named *Study ID* and prefilled from the brief; documentation stages without a session explain the need and keep the form behind a disclosure. Evidence capture was stopped at the user's request.
- Observed results (Node 24.7): `bun run test` passed 89. `bun run build` passed. Playwright passed 19 of 19, including the new `studio-workspace.spec.ts` (no axe violations, no service calls on open or edit).

## 2026-12-07 / Claude Code / Redesign U4: lifecycle and motion

- Scope: `src/research/step-state.ts` gives browser steps the studio's state vocabulary; Studio lifecycle steps expand in place with state, prerequisites, output and action. The studio workspace hook reconnects with a 1–30 s backoff and on `online`, shown as a calm status with *Try now*. Motion is limited to real changes (panel expansion, fact emergence, inspector entrance) and is removed under reduced motion. The code was committed by the project owner in `77f6f5e`.
- Observed results (Node 24.7): `bun run test` passed 95. `bun run build` passed. Playwright passed 22 of 22, including recovery from aborted workspace reads, lifecycle expansion and reduced motion.

## 2026-12-07 / Claude Code / Redesign U5: living artifacts and research operations

- Scope: research drafts became an artifact library with append-only versions, changed-input provenance from each version's input key, search, and four depths (glance, explore, inspect, technical). Plans are marked as interpretation and evidence is shown apart. Consent and the research activity that would run each artifact (not connected) appear where relevant. The duplicated step strip on the drafts view was removed.
- Observed results (Node 24.7): `bun run test` passed 99. Typecheck passed. Playwright passed 23 of 23.

## 2026-12-07 / Claude Code / Redesign U6: intelligence map

- Scope: the Knowledge map gained impact for the focused step, a Map/Outline switch (non-graph alternative), and an understanding rail of gaps, contradictions, assumptions versus evidence, and a change timeline, all derived from saved state in `src/research/intelligence.ts`. The frontend redesign work moved from `feat/llm` to `feat/redesign-frontend` at the project owner's request.
- Observed results (Node 24.7): `bun run test` passed 104. Typecheck passed. Playwright passed 24 of 24. A layout shift in the map toolbar that swallowed clicks was found in the running app and fixed.

## 2026-12-07 / Claude Code / Redesign U7: insights and engineering feedback loop

- Scope: Product impact's default view traces one decision from intent to measured outcome (`src/research/trace.ts`, `ImpactTrace`). Each link is supported, proposed, missing, unsupported or not recorded, in text and shape. Delivery stages beyond *Proposed* are marked *Not recorded* with the missing system named, the outcome link separates association from causation, and *Close the loop* returns to change propagation and the brief. `#project/propagate` now resolves to `#impact/propagate`.
- Observed results (Node 24.7): `bun run test` passed 107. `bun run build` passed. Playwright passed 25 of 25.

## 2026-12-07 / Claude Code / Redesign U8: evaluate and release

- Scope: release journeys for founder, researcher, engineer and phone width (`tests/browser/journeys.spec.ts`); transform-only route and panel motion; `resolve.dedupe` for zod, React and React DOM in Vite; lazy loading for the Studio and Product impact views; removal of dead welcome-lane and sidebar-hint styles; release notes in `docs/design/userly-unified/release-notes.md`.
- Observed results (Node 24.7): `bun run test` passed 107. Typecheck and `bun run build` passed; the main chunk is 372.71 kB (114.64 kB gzip) against the 353 kB (109 kB gzip) baseline. Playwright passed 29 with 1 skipped, and the journeys passed 16 of 16 when repeated four times.

## 2026-12-07 / Claude Code / Single ownership between the workflow server and `api/` (ADR 0004)

- Scope: removed the duplicated project, phase, finding, review and credential models from `api/`. The workflow server is now the only owner. It gained `GET /api/v1/session`, `GET /api/v1/projects/:id/findings` and the `operator` service role, which can read scoped projects but cannot run gate commands. `api/` reads and writes those records through a workflow gateway with the caller's token. Phase changes and reviews go through `submit_workflow_command`. Synthesis output is stored as untrusted drafts. Publication requires a `ux_report` approved at its current digest with usable inputs, and the job checks again before running.
- Persistence: both services stay on SQLite. `api/` services depend on asynchronous repository ports and a `transaction` unit of work. The `bun:sqlite` adapter serialises access and refuses re-entrant use of the outer store. A shared conformance suite defines the behaviour any future adapter must match. Migration version 2 rebuilds the tables `api/` still owns without foreign keys to `projects`. It keeps the old projects, findings and evaluations as read-only `legacy_*_v1` history and fails pending jobs.
- Independent review: six findings, all fixed with regression tests:
  - orphaned v1 records could still run jobs and could not be erased
  - findings were approved after an upstream consent had expired
  - an idempotency key could stay stuck after a crash
  - invalid tokens bypassed the rate limit
  - the ADR's evidence path disagreed with the gate
  - HOLD prerequisites were dropped

  The service credential is now checked at boot.
- Observed results: root `bun run test` passed 71 tests under Node 24.7. The strict backend typecheck passed. `bun run build` passed, and Playwright passed 18 cases on ports 4375/4376. In `api/`, `bun run typecheck` passed, `bun test` passed 85 tests against the real workflow server in-process (97.62% lines, 93.51% functions for `api/` code), and `contract:check` matched 33 paths. A live two-process boot smoke test was not run. No live providers, real participants or research promotion were involved.
- Roles: the owner delegated the policy decision, and least privilege was applied. In `api/`, only authors create participant records. Operators keep job operations, webhook replay, integrations, metrics, audit and erasure.
- Final `api/` result: 86 tests passed.
- After merging into `develop` with the redesign: root `bun run test` passed 110 under Node 24.7. The strict backend typecheck and `bun run build` passed. Playwright on ports 4375/4376 passed 29 cases, and the opt-in capture spec was skipped. `api/` passed 86 tests and `contract:check` matched 33 paths. The merge also restores `api/`, which was broken on `develop`: commit `7656d84` had removed its old repository modules without adding their replacements.
- Open: participant consent is not bound to workflow protocol consent, and evidence segments are not linked to readouts (`GAPS.md`).

## 2026-12-07 / Codex / Research engine and runtime ownership

- Scope at `f4519a9`: `RESEARCH_SCHEMA`, `ARTIFACT_SCHEMA`, `APPROVAL_SCHEMA`, `GATES`, `RUNNER` and `GRAPH`. [ADR 0005](../../../docs/adr/0005-research-engine-runtime-ownership.md) records the application approval policy, durable intake, fixture evidence resolution and inherited engine file formats.
- Verified on Node 24.7 with synthetic fixtures. Root and engine frozen installs passed. `bun run test` passed 110, including invalid and agent approvals, SQLite restart, revised Studio intake facts, scoped HTTP evidence lookup, and E-ID report lineage and consent invalidation. Strict TypeScript passed for the server, workflow and affected test files. The production build and structural contract export passed.
- The Chrome Playwright suite passed 29, including the 10 archived WORKSPACE cases, and skipped the opt-in audit capture. The engine's `bun run verify` passed 260 tests with 99.55% line coverage and 100% function coverage.
- `validate_spec.py` passed 289 entries and 888 dependency links. `validate_codex.py` passed static checks. `run_evals.py --validate` passed 55 eval contracts. The eval runner's 14 unit tests passed. The archived selection by `RESEARCH_SCHEMA`, `APPROVAL_SCHEMA`, `GATES` and `GRAPH` reported `NOT_PASS`, with 10 cases `NOT_IMPLEMENTED` and the installed-harness case `EV-AGENT-03` `NOT_RUN`. Research readiness and phase promotion remain unevaluated.
- The next dependency for real evidence is server-authorised repository and collection provenance, alongside production approval scope and consent enforcement. Fixture registrations carry no real participant data.
- Integration with `develop` at `34beee6` preserved ADR 0004 and assigned ADR 0005 to the research engine boundary. The external API gateway accepts Sensai IDs in workflow findings. Root tests passed 113, API tests passed 86, and the API typecheck and 33-path contract check passed. Strict TypeScript, the workflow contract export and static specification checks passed. Chrome Playwright passed 29 and skipped the opt-in audit capture.

## 2026-12-07 / Claude / v1.1 backend phase 0: baseline

- Scope at `4c0b091` on `feat/2.0-backend`: BE-H01 from `plans/design-v2.0-update.md`. The classification is in `plans/design-2.0/backend/BASELINE.md`, and the phase plan is in `plans/design-2.0/backend/README.md`.
- Observed on Node 24.7 after frozen installs at the root and in `api/`: root `bun run test` passed 113, `bun run typecheck` passed, and `api/` passed its typecheck and 86 tests. The machine's default Node v23.4 cannot run the suite because it is outside `engines` and lacks type stripping.
- No code changed.

## 2026-12-08 / Claude / v1.1 backend phase 1: impact-1 contracts and fixtures

- Scope: BE-H02, H03, H04 and H10. Added `src/workflow/impact.ts` (the contract), `src/workflow/impact-derive.ts` (pure derivation), `server/impact-fixtures.ts` (real-gate scenarios), and the generated fixtures in `src/workflow/fixtures/impact/`. `/contracts` and `bun run contracts` now export `impact`. `workflow-3` is unchanged.
- Observed on Node 24.7: `bun run test` passed 124. The app typecheck passed. A strict check of `server/`, `src/workflow/` and the impact tests passed with `noUnusedLocals`. `api/` passed 86. The fixture drift test passed against files generated by Bun.
- Found and fixed while checking fixture states: kinds with no workflow review (`design_brief`, `development_handoff`) kept Engineering change ACTIVE for ever. Their review is now `null`, and they settle once recorded.
- Synthetic data only. No route serves the trace yet.

## 2026-12-08 / Claude / v1.1 backend phase 2: versioned workflow persistence and isolation

- Scope: BE-H05 and H06. The workflow `projects`, `journal` and `audit` tables now use forward-only migrations under the `workflow` component of `schema_version`, through the shared `server/sqlite-migrations.ts` that the documents store also uses. This closes the GAPS H note on unversioned research tables.
- Observed on Node 24.7: `bun run test` passed 130. A v1.0 file was adopted with byte-identical project bodies. A newer schema was refused. Both components were versioned independently in one file. Cross-project reads were denied with `SCOPE_DENIED`, and foreign artifact inputs never resolved in the trace. The strict backend check passed, and `api/` passed 86.
- The real local database at `~/.local/share/userly` was not opened. Adoption was verified on a reproduced v1.0 schema.

## 2026-12-08 / Claude / v1.1 backend phase 3: trace service and HTTP routes

- Scope: BE-H07, H08, H09 and H11. Added `GET /api/v1/projects/:id/impact` and `/impact/:step` (with step lineage through `inspectLineage`), plus `impact` and `impactStep` response schemas in `/contracts`. Existing routes and schemas are unchanged.
- Observed on Node 24.7: `bun run test` passed 132. The strict backend and app typechecks and the contract export passed. `PLAYWRIGHT_CHANNEL=chrome` on ports 4375/4376 passed 29 and skipped the opt-in audit capture. `api/` passed 86, and `contract:check` matched 33 paths.
- The backend HIGH priority gate is met. Synthetic fixtures only.

## 2026-12-08 / Claude / v1.1 backend phase 4: contextual intelligence foundations

- Scope: BE-M03 to M06. Added bounded step context, grounded `explain`, `challenge` and `next_step` tasks through the existing `GenerationProvider` (deterministic by default), schema and citation checks, and `GET /impact/events`. Added `POST /impact/:step/intelligence`, which allows no operators and fixture projects only.
- Observed on Node 24.7: `bun run test` passed 140. The strict and app typechecks passed. Chrome Playwright on ports 4375/4376 passed 29 and skipped the opt-in capture. `api/` passed 86, and `contract:check` matched 33 paths.
- Fake providers only. Live-model behaviour is unverified, and no provider SDK was added.

## 2026-12-08 / Claude / v1.1 backend phase 5: relationships, evidence, propagation and delivery

- Scope: BE-M01, M02 and M07 to M10. Added deterministic evidence assessment, including a real-gate contradiction scenario, typed relationships with cycle and dangling-input reporting, instance-level propagation with a governance preview, value-free change detection, and delivery records. All are read-only routes under `/impact`.
- Observed on Node 24.7: `bun run test` passed 148. The strict and app typechecks and the contract export passed. Chrome Playwright on ports 4375/4376 passed 29 and skipped the opt-in capture. `api/` passed 86.
- One test failed first because its bearer token was shorter than the 16-character minimum. The test was fixed, and the product was unchanged.

## 2026-12-08 / Claude / v1.1 backend phase 6: outcomes and intelligence evaluation

- Scope: BE-M11 and M12. Added outcome measurements (`outcome-1`) in their own SQLite component, with association-only claims unless a reviewed controlled comparison is named, routes for fixture authors to record and scoped principals to read, and trace integration. Added the EV-PI-01…08 eval catalog, tied to exact test titles.
- Observed on Node 24.7: `bun run test` passed 156. The strict and app typechecks and the contract export passed. Chrome Playwright on ports 4375/4376 passed 29 and skipped the opt-in capture. `api/` passed 86, and `contract:check` matched 33 paths. A scratch run of the `start.ts` wiring on a random port recorded and read an outcome with all three stores in one file. The real `start.ts` was not booted, because port 4176 was held by another process, which was left running.
- One test failed first because it compared an in-memory project containing `stale: undefined` keys with its JSON round trip. The comparison now uses the normalised project. Stored bodies were unchanged.

## 2026-12-08 / Claude / v1.1 backend independent review fixes

- A read-only reviewer covered `4c0b091..HEAD`. It found no CRITICAL or HIGH issues, and reported 4 MEDIUM issues, each reproduced with a script:
  - M1: the trace enabled reviews and finished steps that the gate's `usable` check would hold.
  - M2: grounding gaps let fabricated observations, IDs in text and disabled actions through.
  - M3: a causal outcome claim survived an invalidated comparison, and readouts record no control.
  - M4: delivery and outcome payload values reached operators and research projects.
- All four were fixed, along with L2 and L3. Each has a regression test, and the M1 test checks the trace against `assessGate`. Open: L1 and L4.
- A regression from the fix was caught by `api/`. Importing `requirePayloadAccess` loaded `node:sqlite` into the Bun-hosted in-process workflow server, and 33 `api/` tests failed. The SQLite outcome adapter now lives in `server/outcome-sqlite-store.ts`, and `api/` is back to 86.
- Observed on Node 24.7: `bun run test` passed 159. The strict and app typechecks passed. Chrome Playwright passed 29 with the opt-in capture skipped. `api/` passed 86, and `contract:check` matched 33 paths. The scratch run of the start wiring recorded and read an outcome.
