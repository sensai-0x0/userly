# Userly

Userly is an automated UI/UX research platform. The initial backend baseline brings the deterministic Sensai research engine into the Product Researcher workbench and preserves the application's project workflow and specifications. The first milestone is a local end-to-end research workflow for one pinned repository and one web journey.

| Start here | Contents |
| --- | --- |
| [Project and milestone state](plans/STATE.md) | Project lifecycle, verification and current readiness |
| [Contract inventory](docs/CONTRACTS.md) | Runtime schemas, ownership and integration gaps |
| [H/M/L triage](plans/GAPS.md) | Missing and incomplete work for the first milestone |
| [Source provenance](docs/adr/0002-userly-backend-baseline.md) | Imported revisions and what Userly owns |

## Local development

Bun is the only package manager. `bun.lock` is the lockfile, and there is no `package-lock.json`. Node.js 24 remains the runtime for the unit tests and the SQLite runner, because they use `node:sqlite`. Use Python 3.11 or later for the specification checks.

```sh
bun install --frozen-lockfile
bun run test
bun run build
bun run dev
```

`bun run test` runs the unit tests with Node's test runner. `bun run dev` opens the single-page workspace. Use **Find a workflow** or press **Ctrl+K** (**⌘K** on Mac) to switch views. Research intake, repository metadata, and drafts stay in the browser. Evidence checks read files in the active tab.

### Local workflow API

Use a separate terminal to run the SQLite service on `127.0.0.1:4176`. Set `USERLY_PRINCIPALS` to a private JSON file outside the app directory. Each record has a unique SHA-256 token digest, a principal ID, an `author` or `reviewer` role, and the allowed project IDs. Generate separate credentials for independent authors and reviewers. The browser takes the raw bearer credential. The configuration takes its digest.

```sh
USERLY_PRINCIPALS=/path/to/private/principals.json bun run api
```

The default database is `~/.local/share/userly/workflow.sqlite`. Set `USERLY_DB` to use a different file. Set up both the API and Vite, then open **Workflow API** from the workspace to connect or create a synthetic fixture. Use a fixture to exercise assessment and gated commands. Browser drafts and existing SQLite projects retain independent lifecycles. See the [HTTP contract and credential setup](docs/CONTRACTS.md#local-http-v1).

### Research studio

The **Research studio** view (`#studio`) is a state-aware documentation workspace on top of the same API. It covers six stages: Ideation, Discovery, PMF, POC, Usability and Deployment. In each stage, a collaborator with a stage-specific role drafts a versioned research document that you can edit section by section. Each stage is `INACTIVE`, `ACTIVE`, `FINISHED` or `ERROR`. Opening a stage never starts work.

Drafts come from deterministic templates by default. A finished document is a plan, and the research gates still decide promotion. See [ADR 0003](docs/adr/0003-execution-state-dimension.md), [AI behaviour](plans/AI-BEHAVIOUR.md), [document lifecycle](plans/DOCUMENT-LIFECYCLE.md) and [error recovery](plans/ERROR-RECOVERY.md).

### Language model catalog

Connect to the workflow service, then open **Settings → Language models**. Selecting a provider or clicking **Refresh models** reads its current catalog. Model selections are for browsing. Studio generation continues to use its separate configuration.

- Ollama lists models installed on the same machine as the workflow service at `127.0.0.1:11434`.
- Inject `ANTHROPIC_API_KEY`, `OPENAI_API_KEY` or `XAI_API_KEY` from a secret manager into the workflow service process. Set `ANTHROPIC_WORKSPACE_ID` if your Anthropic key requires a workspace selection.
- For local file storage on macOS or Linux, set `ANTHROPIC_API_KEY_FILE`, `OPENAI_API_KEY_FILE` or `XAI_API_KEY_FILE` to an absolute path outside the worktree. Use a service-owned key file with mode `0600` in a service-owned directory with mode `0700`. File settings take precedence and support rotation by atomically replacing the file. Keep key values out of YAML, shell history and frontend configuration.
- [Providers](config/llm/providers.yaml) and [reference models](config/llm/models.yaml) are versioned YAML. If live discovery is unavailable, the catalog labels cloud examples as reference models and Ollama examples as suggested installs.

The browser tests start a test-only API (`tests/browser/support/e2e-api.ts`) on port 4176 with in-memory stores. If 4175 or 4176 is busy, for example because another checkout is running its tests, set different ports with `PLAYWRIGHT_PORT=4275 USERLY_API_PORT=4276 bun run test:browser`.

Export the structural contract catalog from the workspace root.

```sh
bun run --silent contracts > userly-contracts.json
```

Run the research engine checks with `cd packages/research-engine`, `bun install --frozen-lockfile`, and `bun run verify`. The workbench installs a copy of the local engine, not a link. Run `bun install` at the workspace root again after editing the engine package to refresh that copy.

## Planning and evaluation

The [active v0.4 plan](.archive/active-plan/README.md) and [original archives](.archive/README.md) preserve the inherited requirements and evaluation cases. Run the following from the workspace root:

```sh
python3 .archive/active-plan/scripts/validate_spec.py
python3 .archive/active-plan/scripts/validate_codex.py
python3 .archive/active-plan/scripts/run_evals.py --validate
python3 .archive/active-plan/scripts/test_eval_runner.py
```

Run `bun run test:browser` to exercise the workbench using Playwright Chromium. Set `PLAYWRIGHT_CHANNEL=chrome` to use an existing local Chrome installation. Use [the eval guide](.archive/active-plan/evals/README.md) to select research evaluation cases and check their readiness.
