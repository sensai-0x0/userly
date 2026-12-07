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

## 2026-12-07 / Codex / LLM-00 architecture reconciliation

- Adopted the backend LLM phase PRD and audited FR-01–14 at `77f6f5e`. The project owner approved one model gateway in the workflow service, with Studio in-process and the research API as a scoped consumer. ADR 0005 records ownership and data boundaries.
- Root Node 24.7 tests passed 95 cases. The build and 22 Chrome browser cases passed, with one opt-in audit case skipped. Contract JSON parsed. Engine typecheck and 260 tests passed. Archive validations covered 289 manifest entries, 888 links, 55 eval contracts and 14 runner tests.
- API typecheck, tests and contract check failed at baseline on missing database and repository modules deleted in `7656d84`. The owner approved integrating the ADR 0004 refactor snapshot in this phase. On the candidate with the refactor applied, root tests passed 98, Chrome passed 22 with one audit skip, and API typecheck, 85 tests and the 33-path contract check passed. It preserves the separate workflow and API data owners. No live providers or participant data were used. The dual-process boot smoke was blocked by an occupied workflow port. BE-01 is dependency-ready.

## 2026-12-07 / Codex / LLM-01 domain model

- Added `server/llm-domain.ts` with scoped invocation task, attempt and instruction identities, context digests, versioned prompt/configuration references, artifact and evidence pointers, and budget/usage records. Reused owner IDs, review authority and the existing four-state reducer.
- Five focused tests, a strict domain TypeScript check and all 103 root tests passed. No fixture progressed through a research gate. BE-02 can publish the corresponding schemas and fixture contracts.

## 2026-12-07 / Codex / LLM-02 contracts and fixtures

- Published `llm-provider-1`, `llm-event-1`, scoped HTTP route contracts and credential-free fixtures. Reused existing stage command and status routes. Configured the API conformance check to enforce the canonical OpenAPI and its root mirror.
- Four contract cases, strict TypeScript, 107 root tests, API typecheck, the 33-path contract check and JSON schema export passed. Fixtures model replay and provisional output. Live stream handling remains in BE-08.

## 2026-12-07 / Codex / LLM-03 persistence and migrations

- Added the forward-only invocation migration and SQLite task, context, attempt, artifact pointer, event, instruction and reservation store. Existing stage and workflow tables retain their ownership.
- Six storage tests and strict TypeScript passed. The root suite passed 113 tests. Checks included backup/restore, competing worker reservations, restart recovery, replay, tenant isolation and retention. No real data was used. BE-04 is dependency-ready.

## 2026-12-07 / Codex / LLM-04 configuration and secrets

- Added typed environment configuration, model profiles and metadata-only readiness to the workflow process. Disabled mode needs no credentials, test defaults to mock, and production rejects mock. The environment template documents server-only injection.
- Strict backend TypeScript, four configuration tests, all 117 root tests and the app build passed. Two synthetic credentials were absent from the built client files. Live invocation and deployment approval remain separate.

## 2026-12-07 / Codex / LLM-05 local gateway verification

- Added the workflow gateway and the Anthropic and deterministic adapters. Exact profile selection, policy denial, receipt validation, bounded retry and cancellation use the durable attempt and budget store. Removed direct Claude client creation from API startup composition.
- Six focused gateway cases and strict TypeScript passed. Root tests passed 123, API tests passed 86 and the API's 33-path check and contract exports passed. No external inference or telemetry export ran.
- BE-05 remains on HOLD. The owner limited this run to local verification. The live Anthropic smoke required by BE-05.03 remains open, so dependent phases have not started.
- Renumbered the model gateway decision from ADR 0005 to 0006 because the research engine ownership work also uses ADR 0005. The approved gateway boundary is unchanged.

- Follow-up: one approved synthetic `claude-haiku-5-5` request used the Git-ignored development credential, reserved within the US$0.01 ceiling and returned HTTP 400. There were zero automatic retries. A subsequent local change added redacted rejection categories.

- The redacted diagnostic regression passed, bringing the workspace suite to 124 tests. The owner approved one further synthetic request under the original ceiling. Anthropic returned HTTP 400 and a billing-related rejection with no usage receipt. BE-05.03 remains on HOLD.

## 2026-12-07 / Codex / LLM-05 live provider verification

- Following restored API credit, the owner-authorised Claude Haiku 4.5 synthetic gateway smoke returned the expected structured output, four text deltas and reported usage of 192 input and 12 output tokens. The gateway calculated US$0.000252 at the configured rates. BE-05 is verified.

- Independent retest of the development credential. The first 30-second attempt timed out. The follow-up passed for `claude-haiku-5-5` at the original US$0.01 total ceiling, with two deltas, 256 input tokens, 16 output tokens and US$0.000034 in reported usage. No automatic retries.

## 2026-12-07 / Codex / LLM-06 stage-aware research intelligence

- Consolidated task-to-profile routing, versioned stage prompt and output contracts, bounded fenced context and included-source provenance. Rejects duplicate or unfinished model sections and unbound evidence references. Targeted refinement preserves unrelated content. Existing execution and approval checks stay authoritative.
- Root Node 24.7 suite passed 129 cases. Strict backend TypeScript, build, contract export and archive validations passed. API TypeScript and 86 tests passed, with all 33 OpenAPI paths matching. Chrome passed 22 tests including the WORKSPACE suite, with one opt-in capture skipped. BE-07 orchestration is dependency-ready.
- Independently reran all 129 root tests, the strict backend TypeScript check, and the Studio schema export.

## 2026-12-07 / Codex / LLM-07 execution orchestration

- Confirmed BE-00 through BE-06 on the consolidated baseline `1289f9a`. All 144 current root tests passed before implementation. Reconciled the parallel Phase 07 work into one workflow-model path on `codex/llm-backend-continuation`. The separate worktrees retain their local changes.
- Routed authorised fixture Studio generation and assistance through the shared SQLite-backed gateway. Model output cannot promote a project. The stage transaction records the validated document, invocation link, run status and execution transition. Reservations assign queued corrections at generation or repair boundaries. Cancelled and interrupted runs preserve their checkpoint.
- Node 24.7 root suite passed 150 tests, including six new orchestration cases. Strict backend TypeScript, production build, JSON schema export and static archive validators passed. The research API passed 87 tests and matched 33 OpenAPI paths. Chrome passed 29 tests, including all ten WORKSPACE cases. The opt-in audit capture was skipped. No external model call or real research data was used. BE-08 is dependency-ready.

## 2026-12-07 / Codex / LLM-08 API and event streaming

- Published the authenticated fixture event stream and instruction, capability, usage and operator diagnostic routes in the workflow contract. Validated document and terminal events share the commit transaction. SSE resumes from durable IDs and delivers provisional text only to connected clients. Existing stage command contracts remain in place.
- Node 24.7 root suite passed 153 tests. Strict backend TypeScript, production build, the five-route contract export, archived validators and 14 evaluation runner tests passed. The research API passed 87 tests and matched 33 OpenAPI paths. The real workflow process ran on port 4376 and served all six stages to the fixture client. Chrome had 28 passes and the opt-in capture skip. WORKSPACE-06 timed out in the full run and passed on its isolated rerun.
- BE-09 is dependency-ready. The API worker's originating-job grant and real provider transfer permission are open. No external provider call or real research data was used.

## 2026-12-07 / Codex / LLM-09 security and governance

- Reviewed model permissions, project and tenant scope, consent and deployment boundaries. Added the backend threat model. Stage approval now compares the finished execution revision as well as the canonical document. Studio rejects live gateway composition. Error responses use catalogue messages.
- The additive invocation migration preserves applied task links. Terminal and expired runs scrub raw instruction bodies while retaining exact replay receipts. Tests exercised concurrent reopen, cross-project canaries, credential rotation, scoped events and retention.
- Node 24.7 passed 156 root tests. API typecheck, 87 tests and 33 OpenAPI paths passed. Strict backend TypeScript, production build, schema export and archive validations passed. Release approval and real provider transfers remain separately gated.

## 2026-12-07 / Codex / LLM-10 observability and operations

- Added durable task-to-attempt trace correlation and local, project-scoped operator metrics. Optional observer errors occur after settlement and leave the outcome intact. The operator runbook covers readiness, budget and recovery.
- Node 24.7 passed 157 root tests. Strict backend TypeScript and the seven-route contract export passed. Existing multi-worker budget denials and unknown-usage recovery passed. No external telemetry ran.

## 2026-12-07 / Codex / LLM-11 testing and intelligence evaluations

- Extended the lifecycle catalog through EV-SM-25 and added a versioned three-case intelligence rubric. Node 24.7 passed 160 root tests. The research engine passed 260 tests. The research API passed 87 tests and matched 33 OpenAPI paths. Chrome passed 29 with the opt-in audit case skipped. Strict backend TypeScript, schema export and archive checks passed.
- The 25-request loopback bursts measured p95 of 31.3 ms for starting and 16.9 ms for cancelling. Each burst performed one mutation. Restart and replay verified intact data and rotated bearer scope.
- The owner independently approved each live synthetic batch. The initial provider schema was rejected before inference, and the next run with the compatible schema missed one rubric dimension in each case. Prompt 2 and output schema 2 passed all three revised-prompt evaluations on the fixed rubric, with zero critical findings, no retries and US$0.000418 reported usage. Total reported cost for both inferencing batches was US$0.000824. The owner accepted the Phase 11 evidence. Hosted P0 readiness remains a release gate.

## 2026-12-07 / Codex / LLM-12 local release rehearsal

- Published the local integration pack with contract, event, fixture, authorization and recovery references. Its file links resolved.
- A disposable Node 24.7 workflow database finished six synthetic stages. The independent final-stage approval and the validated document persisted after mock disablement, a local staging- and production-mode restart, and a rollback to `7da7b91`. Waiting input, interrupted-run recovery and durable event replay behaved as expected.
- Separate Node 24.7 and Bun 1.4.5 processes passed local readiness with injected synthetic credentials. A scoped API caller resolved a workflow project, anonymous access returned 401, and the API served all 33 OpenAPI paths.
- The owner approved the local handover and selected `develop` for fast-forward promotion. Hosted secret injection and live smoke remain deferred. No hosted resource was modified.

## 2026-12-07 / Codex / Frontend LLM contracts and Studio

- Imported the byte-identical BE-02 transport schema and event fixtures from `b46b65f`. Kept the existing workflow and research engine authorities. Implemented scoped Studio state, versioned SSE and conditional input, artifact revision conflict recovery and exact source inspection, and capability-aware settings on its existing route.
- Node 24.7 root tests passed 110. Typecheck and the Vite build passed. Chrome Playwright passed 37 with one opt-in audit capture skipped. An independent baseline passed 30 including that capture, and independent artifact validation passed both focused cases. Archive checks passed for 289 entries, 888 links, 55 contracts and 14 runner tests.
- The Anthropic model lookup returned HTTP 200. The isolated backend smoke passed authentication and reached generation, which returned HTTP 400 categorized as billing or API credits. No live Studio handover or release approval. See the frontend implementation ledger for phase-specific dependencies.

## 2026-12-07 / Codex / Live Anthropic gateway smoke

- Repeated the owner-authorized synthetic request after API credits became available. Claude Haiku 4.5 returned the expected structured marker, four streamed deltas and reported usage of 192 input and 12 output tokens. The gateway calculated US$0.000252 using the configured rates. This verifies the provider gateway. Live Studio integration still requires backend handover.

## 2026-12-07 / Claude Code / Refactor Phase 00 baseline

- Baseline `develop` `539d8db` on `chore/refactor-baseline`. Node 24.7: typecheck, build and contract export passed. Root unit tests passed 157 of 176. The 19 failures are in `llm-orchestration`, `stage-http`, `llm-http` and `llm-config` and were introduced by the `codex/llm-userly-front` merge; `6fd3b4c` alone passes 110 of 110. Chrome Playwright passed 32, failed 5 in `llm-stream.spec.ts` and skipped the opt-in audit. The research engine passed 260 tests. `api/` passed 87 tests and matched 33 OpenAPI paths. Archive checks passed for 289 entries, 888 links, 55 contracts and the runner tests.
- No test was disabled. A restore-tested snapshot of the primary checkout's untracked work was written outside Git. See [the Phase 00 record](../../../plans/refactor/phase-00-baseline.md).

## 2026-12-07 / Claude Code / LLM backend wiring restored

- The `87c9ffa` collapse kept only the A2/A3 catalogue side of the server composition, which left the BE-00–BE-12 routes, readiness, invocation store, streams, fixture model and retention timer unreachable. Rebuilt `server/{http,start,stage-service,stage-executor}.ts` as BE plus A2/A3 hunks. A fixture-model run records no catalogue model, and other runs resolve through the catalogue.
- An independent review found no merge losses. Its policy finding was fixed test-first: research projects stay deterministic (`EXTERNAL_TRANSFER_NOT_APPROVED` for an explicit model; executor guard), and fixture projects on the mock model hold explicit selections (`MODEL_SELECTION_UNSUPPORTED`). See `tests/stage-model-policy.test.ts`.
- Node 24.7: unit 181 of 181 (from 157). Chrome 37 passed with 1 opt-in skip (from 32 and 5 failed). `bun run typecheck` now includes the strict server config and passes, and build and contracts pass. A real `server/start.ts` boot with `LLM_MODE=mock` and `USERLY_API_PORT=4377` served `/health/ready`, `/models` and `/contracts` with `llm`, completed the six-stage fixture journey, and shut down cleanly on SIGTERM.

## 2026-12-07 / Claude Code / Refactor RF-01 architecture reconciliation

- Documentation only. Added the refactor register (`plans/refactor/README.md`: RF-00…RF-10, naming, plan catalogue), the decision log (`DECISIONS.md`: RD-00…RD-08), the RF-01 handoff record (ownership matrix, 13-item conflict register, recovered G01–G05, PASS/HOLD/BLOCK and option B definitions), and a draft root `SUPERVISOR.md` limited to runtime advisory authority with no runtime effect. `AGENTS.md` now separates the research-product specification from the engineering-transition register (RD-07).
- No files were moved or deleted, and no code or contracts changed. Relative links in all changed Markdown resolve. Owner decisions RD-01…RD-05 are recorded as explicit blockers for RF-04, RF-06, RF-07, RF-09 and RF-10. None blocks RF-02.

## 2026-12-08 / Claude Code / Refactor RF-02 integrated contracts

- Test-first: added the versioned `capability-1` contracts (`src/workflow/capability-contracts.ts`), field-level accounting (`field-mapping.ts`), a reader/producer compatibility checker (`contract-compat.ts`), an `api/` consumer contract test, and documentation drift guards for the CONTRACTS route table and the STATE lifecycle table. The catalogue export now includes `capability`.
- Node 24.7: root unit 204 of 204, typecheck and build pass. `api/`: 92 tests, typecheck and the 33-path contract check pass. No persistence or UI change.

## 2026-12-08 / Claude Code / Refactor RF-03 backend ports and shared processing

- Test-first: added the shared deterministic processing capability (`server/processing/`), the committed-event outbox port (memory and SQLite, additive versioned `domain_outbox` table in the existing workflow database), the vendor-independent intelligence port, the orchestration port with the legacy stage executor behind it, and import-boundary guards for ADRs 0001/0004/0005/0006 (mutation-checked).
- Node 24.7: root unit 234 of 234, typecheck (browser and strict server) and build pass. `api/` 92 of 92. Chrome 37 passed with 1 opt-in skip. The first browser attempt aborted because the new strict build typecheck caught a typing error in the orchestration adapter; it was fixed before this result.

## 2026-12-08 / Claude Code / Refactor RF-04 model gateway transport and tracing

- Test-first: Bifrost transport adapter behind the existing gateway (provisional RD-03; off by default, host allowlist in config and adapter, no provider key read under Bifrost, no adapter retries, streaming fallback); `route` (provider, model, profile, transport) on every observed attempt; metadata-only trace exporter wired in `createModelGateway`, created only with `USERLY_TRACE_EXPORT_APPROVED=true` (provisional RD-04).
- Node 24.7: root unit 247 of 247 (13 new; one existing observer assertion extended for the additive `route`), typecheck and build pass, boundaries 6 of 6. `api/` 92 of 92. Chrome 37 passed with 1 opt-in skip. No live Bifrost or LangSmith call was made; live smoke is deferred to staging with owner approval.

## 2026-12-08 / Claude Code / Refactor RF-05 frontend contract alignment

- The Studio now sends the Settings model choice with start and regenerate (omitted = default, null = deterministic, pair = model). Client unit tests were written first and failed before the change; a browser spec verifies both the default and the deterministic choice. The Studio clients now use relative imports so they are testable under Node. A boundary guard proves the UI needs no graph SDK and references no provider, trace or principal credential.
- Node 24.7: root unit 251 of 251, typecheck and build pass. `api/` 92 of 92. Chrome 39 passed (2 new) with 1 opt-in skip.

## 2026-12-08 / Claude Code / Refactor RF-06 deterministic parent graph

- Test-first: LangGraph.js parent graph behind the orchestration port (pinned `@langchain/langgraph` 1.7.7, `@langchain/core` 1.5.2). The runner and G01–G05 gate stay the only authority; non-human finalisation pauses for an independent human and is re-gated as the reviewer; SQLite checkpoints (additive versioned `graph_checkpoints`) recover paused runs; per-run routing with legacy fallback and no shadow writes. A concurrent session (refactor-bd) made uncommitted edits during an overlap and handed back; its env-mutating tracing guard was replaced with a silent per-call tracer that leaves `process.env` untouched.
- Node 24.7: root unit 269 of 269 (21 new graph and routing tests), typecheck and build pass, boundaries pass. `api/` 92 of 92. Chrome 39 passed with 1 opt-in skip. The zero-outbound tracing test must stay required for LangChain dependency bumps.

## 2026-12-08 / Claude Code / Refactor RF-07 processing capabilities

- Test-first: capability registry validated against the capability contract; parent graph generalised onto registered handlers (`workflow.command`, `shared.processing` with no model, `synthesis.draft` through the intelligence port with a deterministic template alternative); quarantine under reviewer-only access; idempotent version-checked change sets; a graph-only capability is refused while the graph is off. Vertical journey intent -> evidence -> synthesis -> agent proposal -> human governance -> revision passes deterministically. The runtime Supervisor stays deferred (RD-05, ADR 0003).
- Node 24.7: root unit 278 of 278, typecheck and build pass. `api/` 92 of 92. Chrome 39 passed with 1 opt-in skip.

## 2026-12-08 / Claude Code / Refactor RF-08 part 1 knowledge propagation

- Test-first: a knowledge dependency store separate from the execution graph, with append-only versions; bounded, cycle-safe, scope-bound downstream staleness; upstream backfill proposals from explicitly stated facts only; version-checked application; edges between artifact kinds refused unless the artifact model declares them; an outbox consumer with exactly-once effect under at-least-once delivery.
- Node 24.7: root unit 287 of 287, typecheck and build pass. `api/` 92 of 92. Chrome 39 passed with 1 opt-in skip.

## 2026-12-08 / Claude Code / Refactor RF-08 part 2 optional contextual intelligence

- Test-first, disabled by default: consent before any collection; declared preferences outrank tentative, evidenced, consent-referenced inferences limited to allow-listed dimensions; SSRF-guarded https-only allowlisted retrieval with no redirects, size and time limits; hostile page content cannot trigger calls or sensitive inference; revocation removes inferred profiles. No live collection; a privacy review and DNS pinning are required first.
- Node 24.7: root unit 295 of 295, typecheck and build pass.

## 2026-12-08 / Claude Code / Graph review findings (from session refactor-bd)

- Test-first fixes for an independent read-only review of RF-06/RF-07: synthesis proposals capture their base version at assessment, so a later approval holds (`VERSION_CONFLICT`) instead of overwriting a newer reviewed draft; assessment errors no longer strand a run in `dispatch` (a workflow denial is a gate outcome, anything else is `ASSESS_FAILED` and recoverable, and retry re-enters at the failed step); BLOCK and HOLD are refused before any human decision, with the workflow handler reporting a permissible human-approval proposal as PASS plus needsHuman.
- Node 24.7: root unit 299 of 299, typecheck pass. `api/` 92 of 92.

## 2026-12-08 / Claude Code / Refactor RF-09 governed improvement

- Test-first: deterministic quality and safety evaluators over a versioned dataset; bounded proposals compared with the baseline and rejected on regression; findings recorded as provisional observations through the owner's metacognitive-memory port (ADR-004 option B); independent human review; human-only apply as a new version; reversible rollback; trace records readable only by human operators and reviewers, metadata only.
- Node 24.7: root unit 306 of 306, typecheck and build pass. `api/` 92 of 92.

## 2026-12-08 / Claude Code / Refactor RF-10 integrated verification

- Full matrix on `release/userly-refactor-validation`: clean install; typecheck and build; root unit 307 of 307 (including a new backup and restore rehearsal over all versioned components); `api/` 92 of 92 with the 33-path contract check; research engine 260 of 260; metacognitive memory 21 of 21; db typecheck; contract and OpenAPI exports; Chrome 39 passed with 1 opt-in skip; specification and evaluation validators; secret scan.
- Restart and fault: the real server ran the six-stage journey, was killed with SIGKILL, restarted on the same database with readiness 200 and identical stage states, then shut down cleanly on SIGTERM. Live provider, Bifrost and LangSmith smoke were not run (staging with owner approval). Promotion to `main` awaits a human release decision.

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

## 2026-12-08 / Claude / Merge v1.1 backend into `develop`

- Merged `feat/2.0-backend` (`4e10a48`) into `develop` (`e0e0cd5`). The conflict resolutions are in `plans/git-cleanup.interactions.md` GC-0012.
- Integration changes:
  - Impact intelligence uses its own narrow provider interface and runs deterministically on the server. Routing through the model gateway (ADR 0006) is a follow-up.
  - The RF-10 restore rehearsal now covers the `workflow` and `outcomes` components.
- Observed on Node 24.7: `bun run test` passed 353. `bun run typecheck` passed (app and strict server). `api/` passed 92, and `contract:check` matched 33 paths. The contract and OpenAPI exports passed. Chrome Playwright on ports 4375/4376 passed 39 and skipped 1 opt-in case.

## 2026-12-08 / Claude / RF-00 re-verification

- Re-ran the Phase 00 baseline against `origin/develop` after RF-08 to RF-10 and the v1.1 backend merge. Preserved the 7 remaining local-only commits as `cleanup/*-20261208` tags and an off-Git bundle. Recorded the commits that bypassed PR review. See `plans/refactor/phase-00-baseline.md` §Re-verification.
- Fixed `packages/db`: the live PostgreSQL suite ignored its `RUN_PG_TESTS` opt-in under `bun test`. Regression test `packages/db/tests/live-gating.test.ts` (RD-11).
- Added the guard "one causality authority" to `tests/boundaries.test.ts` for RF-08 knowledge propagation and the Product Impact trace (RD-10).
- Observed on Node 24.7 / Bun 1.3.14, on `5d7477f` plus this change: `bun run test` passed 354. Typecheck and build passed. The contracts export passed. The engine passed 260, and `api/` passed 92 with `contract:check` matching 33 paths. `packages/metacognitive-memory` passed 21. `packages/db` passed 7 and skipped 5 (opt-in live). `validate_spec.py` passed. Chrome Playwright on ports 4285/4286 passed 39 and skipped 1 opt-in case.
- Scope at `f4519a9`: `RESEARCH_SCHEMA`, `ARTIFACT_SCHEMA`, `APPROVAL_SCHEMA`, `GATES`, `RUNNER` and `GRAPH`. [ADR 0005](../../../docs/adr/0005-research-engine-runtime-ownership.md) records the application approval policy, durable intake, fixture evidence resolution and inherited engine file formats.
- Verified on Node 24.7 with synthetic fixtures. Root and engine frozen installs passed. `bun run test` passed 110, including invalid and agent approvals, SQLite restart, revised Studio intake facts, scoped HTTP evidence lookup, and E-ID report lineage and consent invalidation. Strict TypeScript passed for the server, workflow and affected test files. The production build and structural contract export passed.
- The Chrome Playwright suite passed 29, including the 10 archived WORKSPACE cases, and skipped the opt-in audit capture. The engine's `bun run verify` passed 260 tests with 99.55% line coverage and 100% function coverage.
- `validate_spec.py` passed 289 entries and 888 dependency links. `validate_codex.py` passed static checks. `run_evals.py --validate` passed 55 eval contracts. The eval runner's 14 unit tests passed. The archived selection by `RESEARCH_SCHEMA`, `APPROVAL_SCHEMA`, `GATES` and `GRAPH` reported `NOT_PASS`, with 10 cases `NOT_IMPLEMENTED` and the installed-harness case `EV-AGENT-03` `NOT_RUN`. Research readiness and phase promotion remain unevaluated.
- The next dependency for real evidence is server-authorised repository and collection provenance, alongside production approval scope and consent enforcement. Fixture registrations carry no real participant data.
- Integration with `develop` at `34beee6` preserved ADR 0004 and assigned ADR 0005 to the research engine boundary. The external API gateway accepts Sensai IDs in workflow findings. Root tests passed 113, API tests passed 86, and the API typecheck and 33-path contract check passed. Strict TypeScript, the workflow contract export and static specification checks passed. Chrome Playwright passed 29 and skipped the opt-in audit capture.

## 2026-12-08 / Claude / Agent interview A1: contracts and store

- Scope: on `feat/2.0-agent-interview`, built from `feat/2.0-backend` at `4c0b091`. Plan: [agent interview](../../../docs/design/agent-interview/README.md). This phase adds the interview contracts (`src/workflow/interview.ts`), append-only turns and proposal versions in `StageStore` (memory, and SQLite migration 2), the scripted interviewer, `InterviewService` and the routes. Answers reuse the versioned context items. Assumptions are `generated_assumption`. Backflow is decided on the server: a change to a key an earlier stage owns becomes a proposal, and nothing is overwritten.
- Observed results on Node 24.7: `bun run test` passed 140 (27 new). Coverage of the new modules was 94–100% of lines. The strict backend typecheck (`server/**` plus the interview and stage tests, with `@types/node`), `bun run typecheck` and `bun run build` passed. Playwright was not run, because A1 changes no UI.
- Not done: no model interviewer (A2), no UI (A3), and the interview schemas are not yet in the `/contracts` export.

## 2026-12-08 / Claude / Agent interview A2: agent and prompts

- Scope: six phase system prompts derived from the stage registry, a Claude interviewer (`@anthropic-ai/sdk` 1.17.0, approved by the owner; `beta.messages.parse` with structured output, `fallbacks: "default"` and typed errors), and environment selection (`ANTHROPIC_API_KEY`, `USERLY_INTERVIEW_PROVIDER`, `USERLY_INTERVIEW_MODEL` default `claude-sonnet-5-5`, `USERLY_INTERVIEW_EFFORT`).
- Observed results on Node 24.7: `bun run test` passed 146. The strict backend typecheck (42 server and test files, `@types/node`), `bun run typecheck` and `bun run build` passed.
- Unverified: no live Claude call was made, because no credentials were configured. Streaming is deferred (see the plan's A2 notes).

## 2026-12-08 / Claude / Agent interview A3: conversation and canvas

- Scope: the `#studio/interview` Studio tab and Home's *Start a new project*, with a phase rail, the conversation (typing, suggestions, *Suggest for me*, *Skip*), a living phase brief, and backflow review (glow, then the arrow once, then a calm dot). Browser state is the pure reducer in `src/research/interview.ts`, and the client is `src/research/interview-client.ts`. The e2e API now serves the interview with the scripted interviewer.
- Observed results on Node 24.7: `bun run test` passed 155. Playwright (Chrome, ports 4385/4386) passed 31 and skipped 1 (the opt-in audit capture). The strict backend typecheck and build passed.
- Defects found and fixed while building: `role="log"` on the list removed its list semantics (axe); the scrollable transcript was not keyboard-focusable (axe); turn text faded below AA contrast mid-animation (axe), so motion is now transform-only; Audience was duplicated on the canvas; and the scripted interviewer said "noted" for a change that was actually flagged.

## 2026-12-08 / Claude / Agent interview A4: voice

- Scope: on-device speech recognition with live partial words (`src/research/speech.ts` state machine, `useVoice`). The fallback is the server transcription route `POST …/interview/transcribe`, which is author-only, scoped, rate limited, limited to 10 MB, allowlists audio types and reads the body only after the cheap checks. Deepgram `nova-3` sits behind `Transcriber` (owner: no preference). Spoken answers are reviewed before they are sent, and turns record `inputMode: voice`.
- Observed results on Node 24.7: `bun run test` passed 161. Playwright (Chrome, ports 4385/4386) passed 33 and skipped 1. The strict backend typecheck passed.
- Incident during the build: a no-op rewrite in a helper script truncated `tests/browser/support/e2e-api.ts`, so the e2e API exited silently. The file was restored from HEAD and checked against the diff. No other file was affected.
- Unverified: real microphones and a live Deepgram call.

## 2026-12-08 / Claude / Agent interview A5: backflow and indicators

- Most of the scope was delivered within A1 (deterministic, server-side proposals; append-only accept, dismiss and seen; the indicator lifecycle in the domain tests) and A3 (the rail, proposal cards and the browser journey). A5 adds a reduced-motion browser check: the indicator becomes a still amber ring with its *updated* label intact (animation ≤ 0.01 s).
- Observed: `tests/browser/interview.spec.ts` passed 5 in Chrome.

## 2026-12-08 / Claude / Agent interview A6: connect tools (capture map)

- Owner decision: a picker and capture map with no live calls. No `api/` adapters, external requests or writes were added. The scope is a pure catalogue and draft builder (`src/research/integrations.ts`), the `ConnectTools` step, and a *Connect tools* rail stop.
- Observed results on Node 24.7: `bun run test` passed 165. Playwright (Chrome, ports 4385/4386) passed 35 and skipped 1, including the connect journey, which asserts that no external request is made. The strict backend typecheck passed.

## 2026-12-08 / Claude / Agent interview: review fixes, dotenv, live check

- An independent review found 10 issues, and all were confirmed and fixed with regression tests: long-answer 500, client timeout shorter than the server budget plus key reuse on retry, late speech refilling the composer, the microphone left on after the permission prompt, per-phase turn windows, duplicate proposals, the seen/accept race, provider name length, explicit opt-in for external assistance and transcription, and in-place mutation. See the plan's *Review fixes* section.
- `.env` is now loaded with dotenv (`server/env.ts`, imported first; no override; quiet; `USERLY_ENV_FILE`).
- Observed results on Node 24.7: `bun run test` passed 166. Playwright (Chrome, ports 4385/4386) passed 36 and skipped 1. The strict backend typecheck passed. A live smoke test of two `claude-sonnet-5-5` turns returned valid structured replies in about 3 s each. The key came from `.env` and was never printed.

## 2026-12-08 / Claude / Agent interview: merge develop, interview through the model gateway, LangSmith export

- Scope: merged `develop` (`77f1443`, which includes PR #18, merged by another session during this work) into `feat/2.0-agent-interview` on the owner's instruction. The interviewer now runs through the ADR 0006 gateway (`server/interview-gateway.ts`, the `interview_turn` task, owner `interview`, `balanced` profile), for fixture projects only and behind `USERLY_INTERVIEW_TRANSFER_APPROVED`. The direct-SDK `interview-claude.ts` and `interview-provider.ts` were removed. The LangSmith exporter now posts each attempt as a finished root run in the SDK's shape: `id`, `trace_id` and `dotted_order` from the attempt, start and end times, an error code on failure, and a `userly.<task kind>` name with tags. Previously retries collided on the task-wide trace ID and runs had no timing.
- Observed results on Node 24.7: `bun run typecheck` (browser plus strict `tsconfig.server.json`) passed. `bun run test` passed 409. Playwright (Chrome, ports 4385/4386) passed 46 and skipped 1. A live gateway check ran two `claude-sonnet-5-5` interview turns, with `LLM_MODE=anthropic`, a scratch profile config outside the repo, and the key from `.env` via dotenv; both validated, and the PMF answer that changed the market came back as a flagged patch with a reason.
- Not run: the `api/` suites (unchanged by this branch) and live LangSmith export (no `LANGSMITH_API_KEY` configured).

## 2026-12-08 / Claude / Dark mode brought into `feat/2.0-agent-interview`

- Scope: applied the theme commits from the opencode `feat/dark-mode` branch (`d009134` theme, `67149a9` docs) to this worktree, uncommitted. The branch's unrelated Home accordion commit (`d324e29`) was not applied. Its separate worktree (`userly-dark`) was already gone from disk. The one conflict, in `Icon.tsx`, kept both the interview `mic`/`stop` glyphs and the theme `sun`/`moon` glyphs.
- Finished: the axe sweep now covers every area (home, settings, studio, knowledge, impact, library, models) in both themes, plus the interview in dark mode. It found a real defect: after a live switch, elements with colour transitions (and `<html>` under reduced motion) briefly kept light colours, which produced 1.1:1 contrast and a staggered switch. `applyDocumentTheme` and a `data-theme-switching` rule in `motion.css` now suppress transitions for the switching frame.
- Observed results on Node 24.7: `bun run typecheck` and `bun run build` passed. `bun run test` passed 414. Playwright (Chrome, ports 4285/4286) passed 51 and skipped 1. `theme.spec.ts` passed 10 of 10 consecutive runs after the fix (it failed 5 of 5 before it).


## 2026-12-08 / Claude Code / Refactor RF-10 released

- The owner merged release PR #17 (`develop` `77f1443` → `main` `4172d58`). At that head, typecheck was clean and the root suite passed 354/354. No agent merged or pushed `main`. Still owner decisions: ADRs 0008–0011 (Proposed), branch protection, and the staging live smoke tests.

## 2026-12-08 / Claude Code / Owner decisions, branch protection and live smoke

- The owner confirmed ADR 0011 and accepted ADRs 0008, 0009 and 0010 (RD-02 to RD-05) in this session. ADR statuses and `plans/refactor/DECISIONS.md` updated. Nothing was activated: Bifrost and trace export remain off by default, and no Supervisor handler is registered.
- On the owner's instruction, `main` is protected: pull request with one approving review and stale approvals dismissed, resolved conversations required, force pushes and deletion blocked. Admins are not enforced, so the owner can still merge releases. There are no required status checks, because `main` has no CI yet (the `codex/ci-gates` branch is unmerged).
- Owner-approved live smoke (direct transport): one synthetic request through `createModelGateway` to Claude Haiku 5.5 validated structured output, streamed 2 deltas, and reported 256 input and 16 output tokens, billed US$0.000034, in 1.8 s. Bifrost and LangSmith export smoke were **not run**: no Bifrost instance or URL and no LangSmith key or project are configured.

## 2026-12-08 / Claude Code / Bifrost in the live data flow and trace export fixes

- Test-first: live Studio catalogue calls go through Bifrost when `LLM_TRANSPORT=bifrost` (`server/llm/bifrost-catalog.ts`; every catalogue provider as `provider/model`; credentials held by Bifrost; `x-bf-vk` per Bifrost docs). `server/llm/catalog-runtime.ts` chooses the transport and attaches metadata-only telemetry to every live call, direct or Bifrost, and `server/start.ts` uses it. Trace export now sends `start_time`/`end_time` (per the LangSmith run API) and honours `LANGSMITH_ENDPOINT` (LangSmith region hosts only) and `LANGSMITH_WORKSPACE_ID` (`x-tenant-id`).
- Node 24.7: root unit 364 of 364, typecheck pass, `api/` 92 of 92. A live Bifrost smoke was not run: starting a local Bifrost with the Anthropic key was denied by the permission classifier and is left to the owner.

## 2026-12-08 / Claude / Merge develop (4c3a7fd) into feat/2.0-agent-interview

- Conflicts: `server/llm/tracing.ts` was fixed independently on both sides and is now combined. It keeps this branch's SDK-shaped run (per-attempt `id`, `dotted_order`, error and `userly.<task kind>` name) and develop's `TraceSettings`, configurable endpoint and `x-tenant-id` workspace header. `server/start.ts` keeps `createModelGateway` for the interview and develop's `createCatalogRuntime` with Bifrost and the trace observer for Studio. `plans/STATE.md` takes develop's RF-10 release wording. This log keeps both sides.
- Semantic conflict: develop's catalogue observers (`catalog-runtime.ts`, `bifrost-catalog.ts`) built attempts without the `taskKind` this branch requires. They now report `catalogue_call`, which is a new constant in `model-gateway.ts`, rather than guessing a gateway task kind. Regression assertions were added in `llm-tracing.test.ts` and `catalog-bifrost.test.ts`.
- Observed results on Node 24.7: `bun run typecheck` passed. `bun run test` passed 425. Playwright (Chrome, ports 4285/4286) passed 51 and skipped 1. Not run: the `api/` suites, because neither side changed `api/`.

## 2026-12-08 / Claude / v1.1 frontend FE-00: independent experience improvements

- Scope on `feat/2.0-frontend` (from `develop` `77f1443`): the Product impact trace now leads with one *Up next* link and a single primary action. Pending links after it fold to one line and open in place. Delivery says what is not connected once. The rules are in `src/research/trace-view.ts`, and no backend assumption was added.
- Observed on Node 24.7: `bun run test` passed 359. `bun run typecheck` passed (app and strict server). `PLAYWRIGHT_CHANNEL=chrome` on ports 4375/4376 passed 39 and skipped 1 opt-in case, including the extended `product-impact.spec.ts` (keyboard expansion and axe). The running app was inspected at 1280px and 390px. No captures were committed.

## 2026-12-08 / Claude / v1.1 frontend FE-01: contract-driven recorded trace

- Added the recorded trace for `impact-1` (`src/components/impact/`, `src/research/impact-view.ts`, `src/research/impact-client.ts`) beside the browser trace. It has blocker and unavailable-action explanations, dependency-true connectors, empty, loading, error and disconnected states, and `#impact/trace/<step>` deep links. Fixtures load only in `test` and opted-in dev builds, and production contains no fixture chunks.
- Observed on Node 24.7: `bun run test` passed 363. `bun run typecheck` passed. Chrome Playwright on ports 4375/4376 passed 41 and skipped 1 opt-in case, including `impact-recorded.spec.ts` with axe. `bun run build` passed.

## 2026-12-08 / Claude / v1.1 frontend FE-02: live recorded trace

- With a session, Product impact reads `GET /impact` for the connected project, loads step lineage on request, and links artifacts to the existing lineage view (now addressable at `#settings/workflow/artifacts/<id>`). Requests are abortable and keyed by connection. Fixtures are hidden while connected.
- Observed on Node 24.7: `bun run test` passed 363. `bun run typecheck` passed. Chrome Playwright on ports 4375/4376 passed 42 and skipped 1 opt-in case, including `impact-live.spec.ts` against the real workflow server with axe.

## 2026-12-08 / Claude / v1.1 frontend FE-03: asking about a step

- Added *Ask about this step*. It offers the service's three tasks and explains why compare and refine are unavailable. It discloses what is sent, shows the four execution states with cancel and retry, keeps the previous answer, labels answers untrusted with linked citations, and lists recorded activity. No streaming is simulated, because the service is synchronous and push streaming is deferred.
- Observed on Node 24.7: `bun run test` passed 368. `bun run typecheck` passed. Chrome Playwright on ports 4375/4376 passed 43 and skipped 1 opt-in case, including cancel, interruption with retry, and axe against the real workflow server.

## 2026-12-08 / Claude / v1.1 frontend FE-04: change propagation experience

- Added per-artifact impact previews with governance, value-free revision change lists against the kept earlier version, confirmed invalidation from service staleness, *cannot be assessed* from unresolved inputs and loops, a legend, and dependency highlighting on hover and focus. Nothing in this view writes.
- Observed on Node 24.7: `bun run test` passed 371. `bun run typecheck` passed. Chrome Playwright on ports 4375/4376 passed 44 and skipped 1 opt-in case, including a revision recorded through the gate and axe.

## 2026-12-08 / Claude / v1.1 frontend FE-05: delivery and outcomes

- Folded the browser delivery stages into Engineering change. Added recorded delivery records to the Delivery step. Added an outcome panel with the target and baseline, recorded values, association-only claim, stated uncertainty and a link back into research, plus a validated manual entry form for fixture authors. The browser test API now wires the in-memory outcome store and an independent human reviewer credential.
- Found by the browser test: the outcome panel did not reload after recording, because measurements do not change the project revision. Fixed with a local reload.
- Observed on Node 24.7: `bun run test` passed 375. `bun run typecheck` passed. Chrome Playwright on ports 4375/4376 passed 45 and skipped 1 opt-in case.

## 2026-12-08 / Claude / v1.1 frontend FE-06: motion and interaction refinement

- Added motion duration tokens and feature-detected View Transitions, skipped under reduced motion. Steps settle in once only when their recorded state or artifacts changed between responses. The previous trace stays visible while loading, and focus moves to the outcome reading after recording.
- Observed on Node 24.7: `bun run test` passed 378. `bun run typecheck` passed. Chrome Playwright on ports 4375/4376 passed 49 and skipped 1 opt-in case, including reduced motion, 390px with no overflow and a render-time check. `bun run build` passed: main bundle 376.41 kB, impact chunk 39.73 kB. One phone-width test first failed from a stale locator snapshot in the test itself, not the product.

## 2026-12-08 / Claude / v1.1 frontend FE-07: optional advanced experience

- Evaluated each optional item. Built only what the service supports: a saved *Open every step* view (local display preference, fails safe) and a dated activity timeline that pages through the journal cursor. Deferred, with blockers recorded in `plans/design-2.0/frontend/fe-phase-07.md`: a trace graph, branching, background work, proactive recommendations, outcome charts and shared-element transitions.
- Observed on Node 24.7: `bun run test` passed 380. `bun run typecheck` passed. Chrome Playwright on ports 4375/4376 passed 51 and skipped 1 opt-in case. `api/` passed 92. `bun run build` passed: main bundle 376.41 kB, impact chunk 41.09 kB.
- FE-00 to FE-07 are complete on `feat/2.0-frontend`. Nothing was pushed.

## 2026-12-08 / Claude / Merge v1.1 frontend into `develop`

- Merged `feat/2.0-frontend` (`9a54905`) into `develop`, first at `4c3a7fd`, then again over PR #27 at `80094ef` (agent interview and light and dark themes). Conflicts kept both sides (GC-0013). Added a dark-theme axe test for the recorded trace.
- Observed on Node 24.7: `bun run test` passed 451. `bun run typecheck` passed. Chrome Playwright on ports 4375/4376 passed 64 and skipped 1 opt-in case. `api/` passed 92, and `contract:check` matched 33 paths. The contract and OpenAPI exports passed, and `bun run build` passed.

## 2026-12-08 / Claude / RF-10 close-out and ADR 0011 architecture docs

- Revised `agents/metacogna/architecture/02-authority.md` and `03-graphs.md` to ADR 0011: deterministic policy authorises, the Supervisor only recommends, and its recommendation re-enters policy evaluation. Marked the follow-up done in ADR 0011 and `plans/refactor/DECISIONS.md`.
- Updated `plans/refactor/phase-10-release.md` with release PR #24 (`main` `56f06ac`) and replaced the stale "required before promotion" list with a status table.
- Observed on 2026-12-08 through the GitHub API: `main` requires one approving review (admins not enforced), and `develop` is not protected. Bifrost and LangSmith export smoke are still not run.
- Documentation only. No code, contract or test changed, so no suite was re-run. The last observed run on `develop` is the entry above (451 root tests passed, typecheck passed).
## 2026-12-07 / Codex / GitHub Actions verification

- Added push and pull-request workflows on `codex/ci-gates` from `e297b3f`. Both branches run baseline verification and a checksum-pinned Claude Code 2.1.332 installation job. Only `main` runs the engine coverage, Chromium, and specification checks. The CLI job has no checkout, model credentials, or repository permissions.
- Frozen installs with Bun 1.3.14 passed for the root, API, and engine. Node 24.7 passed 157 root tests and the production build. API typecheck and 87 tests passed, and 33 OpenAPI paths matched. The engine passed typecheck and 260 tests with 99.88% line and 100% function coverage. Playwright Chromium passed 29 with one opt-in audit capture skipped.
- The contract export parsed as JSON. Specification validators checked 289 manifest entries, 888 dependency links, 10 Codex skills, and 55 eval contracts. All 14 eval runner tests passed. `actionlint` 1.7.11 passed, and local workflow checks confirmed event routing for both branches and shell syntax.
- The Linux download endpoint responded, and the pinned checksum matched Anthropic's signed release manifest. The hosted Linux install and workflows will be verified on the first GitHub run before enforcing the required-check rulesets.
## 2026-12-07 / Codex / New Project interfaces

- Started `feat/new-project` at local `develop` revision `94e30c6`. Scope: `RUNNER`, `USERLY_HTTP`, `DB_PRIVACY` and `ARTIFACT_SCHEMA`. Published v1 interfaces for profiles, owned projects, explicit membership, project experiments and file registry metadata in the shared workflow contract. The user confirmed the audience for cross-project memory, invitation-only access and the required name and goal.
- Node 24.7 passed 162 root tests, including both catalog contract tests. Frontend typecheck and JSON Schema export passed. The archive validators passed 289 manifest entries, 888 dependency links, 55 eval contracts and 14 eval runner tests. These checks cover contracts and engineering behavior.
- Next implement the versioned SQLite migration and scoped API, then the artifact registry and animated interview. Framework choices, participant reuse semantics and registry sources are in product discovery. No real participant data or provider was used.
## 2026-12-07 / Codex / Settings and experiment Quick Start

- Work moved from detached `f47472d` to `feat/settings`. User and Application settings share the workflow credential and application-wide motion preference. The integrations modal groups twelve providers, shows one description and setup guide at a time, and blurs the other rows. Provider instructions come from `api/services`. The configured research service can provide cached integration status to operators.
- Quick Start uses one synthetic checkout fixture through six stages. The Studio wand requests a stage-specific preview for a canonical fixture revision, compares the output to the original and leaves workflow state and document history intact. Previews are held in the connected tab. Live research and external provider operations were outside this slice.
- Node 24.23.0: `bun run test` passed 114. The Vite production build, strict server/workflow TypeScript check and contract export passed. Chrome Playwright on 4275/4276 passed 32 and skipped the opt-in audit capture. Desktop and phone layouts were inspected. The regression checks cover provider details, blur, focus restoration, all six demo stages and retaining the original across Studio navigation.
- The four README specification commands passed with 289 manifest entries, 888 dependency links, 55 eval contracts and 14 eval-runner unit tests. The Studio preview browser and API paths passed with a fake provider. A synthetic request to the installed local Ollama model timed out after 45 seconds, so real-model output remains unverified.

## 2026-12-08 / Claude Code / Inactive-branch integration (GC-0017)

- Merged `codex/ci-gates`, `feat/new-project` (with the uncommitted Codex catalogue HTTP and migration work), the Home lifecycle part of `feat/dark-mode`, and `feat/settings` into `develop` (`e1896f8`). Settings enhancement previews were ported onto `develop`'s ArtifactWorkspace and StageWorkspace. Comparison columns appear only once a preview exists, and the preview provider has its own narrow `EnhancementProvider` interface.
- Node 24.7.0: `bun run typecheck` passed, and `bun run test` passed 456. `bun test --cwd api` passed 92, and `contract:check` matched 33 paths. `bun run build` and the contract export passed. Chrome Playwright on 4375/4376 passed 69 and skipped the opt-in audit capture.
