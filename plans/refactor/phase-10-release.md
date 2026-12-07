# RF-10 — Integrated verification and release readiness

| Field | Value |
| --- | --- |
| State | **ACCEPTED: released.** The owner merged release PR #17 (`develop` `77f1443` → `main` `4172d58`) after the verification below. No agent merged or pushed `main`. |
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

On 2026-12-08 the repository owner merged **PR #14 (`develop → main`)**, releasing RF-00 to RF-09 (`main` `101dd83` contains `develop` `be122c5`). RF-10's own additions (the restore rehearsal and this report) are on `develop` and go to `main` through the next owner-approved release PR.

## Required before promotion to `main` (human)

1. **Release approval** for a `develop → main` PR. No agent merges it.
2. **Branch protection** for `main` and `develop`. It is still not configured (RD-01, from Phase 00).
3. **Open owner decisions** (each now has a Proposed ADR: 0008, 0009, 0010 and 0011; see [DECISIONS.md](DECISIONS.md)):
   - RD-01: push and merge rules;
   - RD-02: an ADR for TypeScript LangGraph (provisionally implemented);
   - RD-03: an ADR 0006 amendment for the Bifrost transport (provisionally implemented, off);
   - RD-04: LangSmith export approval (off);
   - RD-05: supervisor and runtime-agent ADR (not activated).
4. **Staging:** owner-approved live smoke for the provider, Bifrost and trace export.
5. **Follow-ups (recorded, not blocking engineering acceptance):**
   - consolidate the two Anthropic paths (D-2/D-3);
   - migrate the research API off its direct SDK (ADR 0006 gap);
   - DNS pinning before contextual intelligence goes live;
   - durable storage for improvement history (with `packages/db`);
   - human-reviewed LLM judges.
