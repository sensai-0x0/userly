# Userly. 

Userly is building not juet an Automated UI/UX Researcher - it will become a Product Intelligence Platforo "ProductOps". The capabiliries of a well harnessed model has shifted the time/capital expensive development phase. More than ever the insights gathered across your organisation are going to lsnd with Product Managers/Enginwers We envision that as the system develops it will be improving communication beteen teams, and give the executives some insight quickly as to where the blockers are. Userly learns across your experimente, feature requests and through to se

defexts where the deliverables for a given goal can be elicited through continuous updates. initial backend baseline brings the deterministic Sensai research engine into the Product Researcher workbench and preserves the application's project workflow and specifications. The first milestone is a local end-to-end research workflow for one pinned repository and one web journey.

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

Drafts come from deterministic templates by default. Set `LLM_MODE=mock` to run fixture Studio generation through the local gateway. Set `USERLY_ASSISTANCE=local` to enable optional guidance. Live credentials alone do not activate external Studio inference. The [LLM configuration phase](plans/.archive/backend/userly-llm-phases/phase-04.md) and [environment template](.env.example) document model settings and readiness. The workflow process reads its environment directly. A finished document is a plan, not research evidence, so the research gates still decide promotion. See [ADR 0003](docs/adr/0003-execution-state-dimension.md), [AI behaviour](plans/AI-BEHAVIOUR.md), [document lifecycle](plans/DOCUMENT-LIFECYCLE.md) and [error recovery](plans/ERROR-RECOVERY.md).

The fixture event API supports resumable streams and scoped queued instructions. See [Fixture LLM transport](docs/CONTRACTS.md#fixture-llm-transport). To exercise all six stages, start the workflow service with `LLM_MODE=mock`, set `USERLY_FIXTURE_TOKEN` to a scoped author token, and pass a fresh project ID in that token's scope.

```sh
node scripts/llm-fixture-journey.ts http://127.0.0.1:4176 llm-cli-fixture
```

The workflow service uses port 4176 by default. Set `USERLY_API_PORT` and pass the matching origin if that port is busy.

**Agent interview.** New projects start with a conversational interview about each phase, at `/api/v1/projects/:id/interview` (see the [plan](docs/design/agent-interview/README.md)). The server loads `.env` with dotenv before reading configuration. Existing variables win, and `USERLY_ENV_FILE` points at another file. Claude conducts the interview only through the single model gateway (ADR 0006), as the `interview_turn` task on the `balanced` profile. That needs `LLM_MODE=anthropic` with configured profiles, and `USERLY_INTERVIEW_TRANSFER_APPROVED=true`. It applies only to synthetic fixture projects. Gateway budgets, Bifrost routing and metadata-only LangSmith export (ADR 0010) all apply. Otherwise, and whenever a model reply fails or doesn't validate, the deterministic scripted interviewer answers, and each turn records which one produced it. Voice uses the browser's on-device speech recognition. For browsers without it, set `USERLY_TRANSCRIPTION_PROVIDER=deepgram` and `DEEPGRAM_API_KEY` (`USERLY_TRANSCRIPTION_MODEL`, default `nova-3`). Audio is held in memory for one request and never stored.

Studio documents use deterministic templates by default. A finished document is a plan, not research evidence, so the research gates still decide promotion. See [ADR 0003](docs/adr/0003-execution-state-dimension.md), [AI behaviour](plans/AI-BEHAVIOUR.md), [document lifecycle](plans/DOCUMENT-LIFECYCLE.md) and [error recovery](plans/ERROR-RECOVERY.md).

**Quick Start** opens an isolated six-stage checkout experiment with preloaded synthetic inputs and example enhancements. Open it from Home or Studio.

In a connected synthetic fixture, choose the wand in any stage document to preview a stage-specific rewrite. The transformed column starts empty. When populated, it shows suggestions alongside the exact original revision for the current tab. To enable local previews, run [Ollama with cloud features disabled](https://docs.ollama.com/faq#how-do-i-disable-ollamas-cloud-features) (`OLLAMA_NO_CLOUD=1`) with an installed local model on `127.0.0.1:11434`. Set `USERLY_ENHANCEMENT_MODEL` to that model’s name when starting the workflow service. For example:

```sh
USERLY_PRINCIPALS=/path/to/private/principals.json USERLY_ENHANCEMENT_MODEL=your-local-model bun run api
```

### Settings and integrations

**Settings → User** controls reduced motion and the current tab’s workflow credential. **Settings → Application → Integrations** lists GitHub and the research provider setup guides in [api/services](api/services/README.md). Store provider credentials in the research service environment. To display configured provider status, set `USERLY_RESEARCH_API_ORIGIN=http://127.0.0.1:8000` when starting Vite and connect with a workflow operator credential. Status comes from the research service’s cached integration records.

The browser tests start a test-only API (`tests/browser/support/e2e-api.ts`) on port 4176 with in-memory stores. If 4175 or 4176 is busy, for example because another checkout is running its tests, set different ports with `PLAYWRIGHT_PORT=4275 USERLY_API_PORT=4276 bun run test:browser`.

To inspect the synthetic intelligence journeys manually, start the test API with Node 24 and opt the Vite development server into fixtures. Use a separate terminal for each process.

```sh
USERLY_API_PORT=4176 node tests/browser/support/e2e-api.ts
```

```sh
VITE_USERLY_LLM_FIXTURES=true bun run dev --host 127.0.0.1
```

Open `#studio/ideation` and connect to `llm-fixture-success`, `llm-fixture-reconnect`, `llm-fixture-failure`, `llm-fixture-cancel` or `llm-fixture-approval`. The fixture author and reviewer credentials are defined in [the loopback test service](tests/browser/support/llm-fixture-api.ts). Each fixture has its own in-memory stage store and is reset when the test API restarts. Studio identifies the synthetic connection on screen. The standard production build disables this fixture mode.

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

## Continuous integration

GitHub Actions runs on pushes to `develop` and `main` and on pull requests targeting either branch.

| Check | Branches | What it verifies |
| --- | --- | --- |
| Baseline verification | `develop`, `main` | Workbench typecheck and production build, workflow tests, and research API typecheck, tests, and OpenAPI conformance. |
| Claude Code CLI | `develop`, `main` | Installs the pinned, checksum-verified Linux CLI and verifies its version on a runner without a checkout or model credentials. |
| Main verification | `main` | Research engine typecheck and coverage checks, Chromium fixture journeys, contract export, and specification and evaluation tooling checks. |

After the checks have reported on GitHub, require **Baseline verification** and **Claude Code CLI** in both branch rulesets. On `main`, also require **Main verification** and an independently approved pull request. If enabling a merge queue, add the `merge_group` trigger to the workflows that supply required checks. [GitHub ruleset documentation](https://docs.github.com/en/repositories/configuring-branches-and-merges-in-your-repository/managing-rulesets/available-rules-for-rulesets)

When upgrading Claude Code, update the pinned version and Linux x64 checksum together using the signed release manifest. [Claude Code binary integrity](https://code.claude.com/docs/en/setup#binary-integrity-and-code-signing)

CI uses synthetic fixtures. Research promotion, real collection, and publication require the separate runtime gates and human approvals described in the [contract inventory](docs/CONTRACTS.md).
