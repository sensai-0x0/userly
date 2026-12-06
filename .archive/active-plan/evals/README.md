# Evaluation navigation

Start with the [catalog](catalog.json) or the app's Evaluations tab. Filter by phase, contract ID, grader or lane. Open the selected case Markdown for the scenario, expected result and evidence requirements. Case metadata comes from its front matter and the catalog mirrors it.

| Suite | Purpose | Grader |
| --- | --- | --- |
| WORKSPACE | Local production UI, phase navigation, contract search, evaluation discovery and read-only behavior | Playwright |
| G00 | Cross-cutting research runtime checks | pytest or human review |
| G01–G04 | Repository, discovery, PMF and POC usability runtime checks | pytest or human review |
| G05 | Live UX after the POC | pytest or human review |
| AGENT | Optional installed coding-harness checks | Harness procedure |

The React app's **v0.4 Eval add-on** filter shows the original 45 cases in the active catalog. The [unpacked add-on](../../extracted/ux-researcher-eval-addon-v0.4/) preserves the upstream runner and test specifications. Run the active scripts below for the current workspace and its additional browser cases.

The current WORKSPACE browser cases exercise the implemented React app. The G00–G05 pytest mappings describe expected research runtime behavior. Missing runtime tests, skipped tests, and timeouts remain visible in the report. Human cases remain `HOLD_REVIEW` until the independent evidence checkpoint is approved. Installed-harness cases remain `NOT_RUN` in the offline runner.

## Run from the workspace root

```sh
python3 .archive/active-plan/scripts/run_evals.py --validate
python3 .archive/active-plan/scripts/test_eval_runner.py
python3 .archive/active-plan/scripts/run_evals.py --list --phase G02
python3 .archive/active-plan/scripts/run_evals.py --list --spec CONSENT
python3 .archive/active-plan/scripts/run_evals.py --run --phase WORKSPACE
python3 .archive/active-plan/scripts/run_evals.py --run --case EV-WORKSPACE-03
```

Install dependencies with `bun install --frozen-lockfile` and prepare Chromium once with `bunx playwright install chromium`. To use an existing Chrome installation set `PLAYWRIGHT_CHANNEL=chrome`. Browser checks run against a local preview of the production build. Use `bun run test:browser` to run all browser cases in one preview session and get assertion-level diagnostics.

Select a case, phase or spec explicitly for execution. Use repeatable `--phase` flags to include G00 in a research milestone selection. The runner writes a JSON result to stdout, with engineering status scoped to the selected automated checks. Research readiness and approval are outside this runner. Use the [eval loop](loop.md), [tooling decision](tooling.md) and [implementation rules](../.agents/rules/INDEX.md) to plan new cases or repairs.
