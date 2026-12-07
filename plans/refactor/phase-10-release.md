# RF-10 — Integrated verification and release readiness

| Field | Value |
| --- | --- |
| State | **ACCEPTED: released.** The owner merged release PRs #14, #17 and #24 to `main` after the verification below (see [the release record](#human-release-decision-recorded-evidence)). No agent merged `main`. |
| Branch | `release/userly-refactor-validation` from `develop` `be122c5` |
| Environment | Node 24.7.0, Bun 1.3.14, Python 3.11.6, Chrome (Playwright) |

## Verification matrix (all run on this branch)

| Suite | Command | Result |
| --- | --- | --- |
| Clean install | `bun install --frozen-lockfile` (root, `api/`, `packages/*`) | Pass |
| Typecheck: browser plus strict server, workflow, llm, scripts and tests | `bun run typecheck` | Pass |
| Build | `bun run build` (includes the typecheck) | Pass (via the browser suite's web server) |
| Root unit and integration | `bun run test` | **307/307** |
| External research API | `api/`: `bun run typecheck`, `bun test`, `bun run contract:check` | Pass; **92/92**; 33 OpenAPI paths match |
| Research engine | `packages/research-engine`: `bun run verify` | **260/260** |
| Metacognitive memory (owner's package) | `packages/metacognitive-memory`: `bun run verify` | **21/21** |
| DB package (owner's package, ADR 0007) | `packages/db`: `bun run typecheck` | Pass |
| Contract export | `bun run contracts`, `bun run openapi` | Pass (446 KB catalogue including `capability`) |
| Browser regression | `bun run test:browser` (Chrome) | **39 passed**, 1 opt-in audit skipped |
| Specifications and evaluations | `validate_spec.py`, `validate_codex.py`, `test_eval_runner.py`, `run_evals.py --validate` | Pass (289 entries, 888 links, 55 eval contracts) |
| Security | Boundary guards (vendor SDKs, hosts, graph, knowledge, improvement and UI credentials) in the unit suite; secret-pattern scan of tracked files; no tracked `.env`, key or PEM files | Pass |
| Migration and restore | `tests/restore-rehearsal.test.ts`: consistent `VACUUM INTO` snapshot of the live database, restore to a new path; versioned components `documents@1`, `domain_outbox@1`, `graph_checkpoints@1` and `llm_invocations@2` intact; workflow records, undelivered events and graph checkpoints readable | Pass |
| Restart and fault | Real `server/start.ts` (mock model): six-stage journey → **SIGKILL** → restart on the same database | Readiness 200; **stage states identical before and after the crash**; SIGTERM shuts down cleanly |
| Offline LLM evaluation | The evaluation catalogue (EV-SM-01…25) traced to executed tests in the unit suite | Pass (no live provider) |
| Live provider, Bifrost, LangSmith smoke | Staging only, with owner approval | **Not run** (as designed) |

## Parity and preservation

- **Feature parity.** No route, feature, evidence label or contract was removed. The workflow command through the graph produces exactly the same project as the legacy runner (`tests/parent-graph.test.ts`, `tests/graph-routing.test.ts`). Legacy fallback remains for new runs.
- **Records and relations.** No destructive migration. Every storage change is additive and versioned (`domain_outbox`, `graph_checkpoints`), and newer-version databases are refused. Field-level accounting and quarantine hold originals (RF-02/03).
- **Data loss.** None unaccounted. Phase 00 snapshots, bundles and tags remain in `../backups/phase00-20261207/`.

## Runtime ownership and dependency boundaries

| Layer | Owner | Enforced by |
| --- | --- | --- |
| Contracts | `src/workflow` (TypeScript and Zod); `api/` readers checked for compatibility | `tests/contract-compat.test.ts`, `api/tests/unit/workflow-contract.test.ts`, `tests/contract-docs.test.ts` |
| Authority | Runner plus G01–G05 gate (unchanged); graph routes deterministically; human decisions are independent and re-gated | `tests/parent-graph.test.ts`, `tests/graph-review-fixes.test.ts` |
| Model access | Single gateway (ADR 0006); Bifrost transport off by default; metadata-only trace export off until approved | `tests/llm-bifrost.test.ts`, `tests/llm-tracing.test.ts`, boundary tests |
| Processing, knowledge, improvement, contextual intelligence | Deterministic; no model or provider imports; contextual intelligence disabled by default | Boundary tests |

## Rollback

- **Code:** revert the phase merge on `develop`. Each phase is one merge commit (PRs #1–#13).
- **Runtime:** set the graph routing switch off for new runs (existing graph runs stay resumable), and unset `LLM_TRANSPORT` to return to the direct adapter.
- **Data:** restore a consistent `VACUUM INTO` snapshot, as rehearsed in `tests/restore-rehearsal.test.ts`. Additive tables can stay in place.

## Human release decision (recorded evidence)

- **PR #17** (`develop → main`), merged by the repository owner: `main` `4172d58` contains `develop` `77f1443`. At that head, typecheck was clean and the root suite passed 354/354, including PR #18 (RF-00 re-verification) and the `feat/2.0-backend` merge.

On 2026-12-08 the repository owner merged **PR #14 (`develop → main`)**, releasing RF-00 to RF-09 (`main` `101dd83` contains `develop` `be122c5`). RF-10's own additions (the restore rehearsal and this report) were then released by PR #17.

- **PR #24** (`develop → main`), merged by the repository owner under `main`'s branch protection (`main` `56f06ac`): released PR #22 (ADRs 0008–0011 accepted, `main` protection and the direct-transport live smoke recorded) and PR #23 (RD-05 register row). Documentation only.

## Release prerequisites: status

| Prerequisite | Status |
| --- | --- |
| Release approval for `develop → main` | Done: PRs #14, #17 and #24, each merged by the owner. No agent merged `main`. |
| Branch protection (RD-01) | **Partly done.** `main` requires one approving review (admins not enforced). `develop` is **not protected** (GitHub reports "Branch not protected", checked 2026-12-08). RD-01 itself is still PROPOSED. |
| Owner decisions RD-02…RD-05 | Done: ADRs 0008–0011 accepted by the owner on 2026-12-08 ([DECISIONS.md](DECISIONS.md)). Bifrost stays off by default; trace export stays off until the deployment flag and a LangSmith project are set; no Supervisor is activated. |
| Live smoke | **Partly done.** Direct transport passed (owner-approved, see the build log). Bifrost and LangSmith export smoke were not run: no Bifrost instance, LangSmith key or project is configured. |
| Architecture docs to ADR 0011 | Done: `agents/metacogna/architecture/02-authority.md` and `03-graphs.md` revised to the advisory Supervisor. |

**Follow-ups (recorded, not blocking engineering acceptance):**

- consolidate the two Anthropic paths (D-2/D-3);
- migrate the research API off its direct SDK (ADR 0006 gap);
- DNS pinning before contextual intelligence goes live;
- durable storage for improvement history (with `packages/db`);
- human-reviewed LLM judges.
