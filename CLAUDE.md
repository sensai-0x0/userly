# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

`AGENTS.md` (imported above) defines scope, authority and verification, and it prevails over this file. See [README.md](README.md) for full setup and [project state](plans/STATE.md) for readiness and recorded verification.

## Commands

Bun is the only package manager. Run unit tests and the SQLite workflow server on **Node 24**, because they need `node:sqlite` and unflagged type stripping. The default `node` on this machine may be 23.x, which is outside `engines`. Use `export PATH=~/.nvm/versions/node/v24.7.0/bin:$PATH` if needed.

```sh
bun install --frozen-lockfile          # also run inside api/ and packages/research-engine/
bun run typecheck                      # src/ (browser) + tsconfig.server.json (strict server/, workflow, llm, tests)
bun run build                          # typecheck + vite build
bun run test                           # node --test tests/*.test.ts
node --test tests/llm-http.test.ts     # a single file
node --test --test-name-pattern="Phase 08" tests/llm-http.test.ts   # a single test
bun run test:browser                   # Playwright; starts tests/browser/support/e2e-api.ts on 4176
PLAYWRIGHT_PORT=4275 USERLY_API_PORT=4276 bun run test:browser      # when another checkout holds the ports
bun run --silent contracts > userly-contracts.json                  # export contract catalogue
USERLY_PRINCIPALS=/path/outside/repo.json bun run api               # workflow server on 127.0.0.1:4176
```

Sub-packages have their own suites:

- `api/` (Bun + Hono external research API): `bun run typecheck`, `bun test`, `bun run contract:check` (must match `external_openapi.yaml`).
- `packages/research-engine/`: `bun run verify`. After editing the engine, rerun `bun install` at the root because the workbench installs a **copy**, not a link.
- Specification and eval checks (Python 3.11+): `python3 .archive/active-plan/scripts/{validate_spec,validate_codex,test_eval_runner}.py` and `run_evals.py --validate`.

## Architecture

There are three runtimes behind one contract layer:

- **`src/`** contains the Vite/React single-page workbench (Research studio at `#studio`) and the shared contracts. **`src/workflow/`** owns the versioned project, phase, command, artifact and HTTP contracts that the server and API import. `machine.ts` defines the phase machine and the **G01–G05** runtime gates. `execution-reducer.ts` is the only path for Studio stage-state changes (four states: `INACTIVE`/`ACTIVE`/`FINISHED`/`ERROR`, per ADR 0003).
- **`server/`** contains the Node SQLite workflow service. `runner.ts` and `gate.ts` are the authority for workflow mutations. Gate results are deterministic PASS/HOLD/BLOCK, and approvals require an independent human reviewer. `stage-*.ts` runs Studio documentation. `llm-*.ts` and `model-gateway.ts`/`model-provider.ts` form the single model gateway (ADR 0006). The model catalogue is `config/llm/{providers,models}.yaml`. Vendor SDKs live only in `server/llm/adapters.ts`.
- **`api/`** contains the Bun/Hono external API (33 OpenAPI operations). It reads and writes projects, phases, findings and reviews **only through the workflow server** (ADR 0004), and it owns participants, consent, evidence, jobs and synthesis drafts.
- **`packages/research-engine/`** (`sensai-uiux`) contains deterministic intake, methodology, sampling and evidence validation (ADR 0001, 0005).

Key invariants that span files:

- LLM output is a proposal, never an authorisation, and never research evidence. A finished document is a plan. Opening or inspecting a stage never calls a provider. See `.agents/rules/state-execution.md`.
- Browser drafts and backend SQLite projects have independent lifecycles. Do not merge them without a migration contract.
- `LLM_MODE=mock` gives deterministic generation, and `VITE_USERLY_LLM_FIXTURES=true` enables synthetic Studio fixtures in development only.
- ADRs `docs/adr/0001`–`0006` govern until superseded. Check `docs/CONTRACTS.md` before changing a contract.

## Refactor programme and git state

- The active brief is [`agents/MASTER_PROMPT_v0.3.md`](agents/MASTER_PROMPT_v0.3.md). Its phases 00–10 run in order, and the phase register, decision log and handoff records live in [`plans/refactor/`](plans/refactor/README.md). Runtime advisory authority is in [SUPERVISOR.md](SUPERVISOR.md) (draft, no runtime effect). Do not install LangGraph, replace the gateway, move directories or add databases before that phase's gate passes.
- Branch from `develop` and target PRs at `develop`. `main` is release-only and needs human approval. Do not commit, push or merge without explicit authorisation.
- Many worktrees are active, owned by Codex and other Claude sessions. Never reset, clean, stash-pop, or remove a worktree or branch. Record git observations in `plans/git-cleanup.interactions.md` (append-only ledger), and record verification results in `.archive/active-plan/harness/build-log.md`.
- The server has two model paths that must stay wired together: the catalogue runtime (`models`, A2/A3: `/models`, per-run model selection) and the BE-00–BE-12 LLM layer (`llm-http.ts` routes, `/health/ready`, invocation store, run streams, fixture `StageModel` for `LLM_MODE=mock`). A merge once silently dropped the second. Keep `bun run typecheck` green, and never resolve a server conflict by taking one side wholesale.
