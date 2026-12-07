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

Studio documents use deterministic templates by default. A finished document is a plan, not research evidence, so the research gates still decide promotion. See [ADR 0003](docs/adr/0003-execution-state-dimension.md), [AI behaviour](plans/AI-BEHAVIOUR.md), [document lifecycle](plans/DOCUMENT-LIFECYCLE.md) and [error recovery](plans/ERROR-RECOVERY.md).

**Quick Start** opens an isolated six-stage checkout experiment with preloaded synthetic inputs and example enhancements. Open it from Home or Studio.

In a connected synthetic fixture, choose the wand in any stage document to preview a stage-specific rewrite. The transformed column starts empty. When populated, it shows suggestions alongside the exact original revision for the current tab. To enable local previews, run [Ollama with cloud features disabled](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features) (`OLLAMA_NO_CLOUD=1`) with an installed local model on `127.0.0.1:11434`. Set `USERLY_ENHANCEMENT_MODEL` to that model’s name when starting the workflow service. For example:

```sh
USERLY_PRINCIPALS=/path/to/private/principals.json USERLY_ENHANCEMENT_MODEL=your-local-model bun run api
```

### Settings and integrations

**Settings → User** controls reduced motion and the current tab’s workflow credential. **Settings → Application → Integrations** lists GitHub and the research provider setup guides in [api/services](api/services/README.md). Store provider credentials in the research service environment. To display configured provider status, set `USERLY_RESEARCH_API_ORIGIN=http://127.0.0.1:8000` when starting Vite and connect with a workflow operator credential. Status comes from the research service’s cached integration records.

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
