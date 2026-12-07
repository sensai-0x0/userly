# Refactor decision log

Append-only. Each decision records its source, its status, and who decided. `OPEN` decisions name the phase they block. A coordinator decision is reversible and needs no new authority. Owner decisions are needed when a decision changes an accepted ADR, authority, or external exposure.

| ID | Decision | Status | Decided by | Blocks |
| --- | --- | --- | --- | --- |
| RD-00 | Phase 00 dispositions: Butler PDF kept as a separate product, moves committed, `agents/` and `refactorv0.2/` committed, local-only heads tagged `cleanup/*` and bundled off-Git rather than pushed (the repository is public) | ACCEPTED 2026-12-07 | Owner, with the coordinator choosing the tagging method | — |
| RD-00a | git-cleanup D2: the backend `src/workflow/llm-http-contracts.ts` (blob `18cef9f`) is canonical. The server composition was repaired so both programmes pass. | ACCEPTED on evidence 2026-12-07 | Coordinator (evidence: unit 176/176, Chrome 37/37, ledger GC-0011) | — |
| RD-01 | **Branching and pushing.** Agents work on short-lived branches from `develop`, push those branches and open PRs to `develop`, and merge only when the owner authorises it for that work. No agent pushes or merges to `main`. `agents/SUGGEST-SEQUENCE.md` ("merge to develop and push to origin") and the `refactorv0.2` push clause are overridden. | PROPOSED; the current session operates under it with the owner's authorisation | Owner to confirm. Also open: D7 (push archive tags) and branch protection. | RF-10 |
| RD-02 | **Runtime language for the orchestration graph.** The master prompt (v0.3 :253) and ADRs 0003/0006 imply TypeScript inside the existing server (LangGraph.js). `agents/metacogna/README.md` and `LANGGRAPH.md` assume Python, Pydantic and PostgreSQL. No ADR approves Python or a new database. | PROVISIONAL (RD-09): implemented as TypeScript LangGraph.js in the existing runtime (pinned 1.7.7 / core 1.5.2); no Python, no new database. An ADR confirming this is still owed. | Owner to confirm | — |
| RD-03 | **Bifrost against ADR 0006.** ADR 0006 places one TypeScript gateway in `server/` with no extra deployment. Bifrost adds a process behind it. Proposal: Bifrost is an adapter behind `server/model-gateway.ts`, recorded as an ADR 0006 amendment. | PROVISIONAL (RD-09): implemented as a transport adapter behind `server/model-gateway.ts`, off by default; owner may still amend ADR 0006 | Owner to confirm | — |
| RD-04 | **LangSmith tracing.** ADR 0006 keeps LangSmith export off until approved. v0.3 and metacogna ADR-008 require it. | PROVISIONAL (RD-09): export requires `USERLY_TRACE_EXPORT_APPROVED=true` and is metadata only (no prompts or outputs) | Owner to approve before enabling | — |
| RD-05 | **Supervisor authority and runtime agents.** v0.3 and `agents/metacogna/SUPERVISOR.md` make the Supervisor advisory only. `agents/metacogna/architecture/03-graphs.md` and `02-authority.md` give it authorisation. ADR 0003 rejects multiple runtime agents. Proposal: advisory only, as in the root [SUPERVISOR.md](../../SUPERVISOR.md), plus an ADR that supersedes ADR 0003's "no runtime agents" clause before RF-07. | OPEN. The root `SUPERVISOR.md` is drafted as advisory only and has no runtime effect. | Owner | RF-07, RF-09 |
| RD-06 | **Phase namespace.** Use `RF-00…RF-10` and the prefixes in [README.md](README.md#naming). | ADOPTED (coordinator; reversible) | Coordinator | — |
| RD-07 | **Active-plan pointer.** Root `AGENTS.md` names `.archive/active-plan/` as the active plan, and `CLAUDE.md` names the master prompt. Resolution: `.archive/active-plan/` remains the research-product specification, and `plans/refactor/` is the engineering-transition register. `AGENTS.md` now says so. | ADOPTED (coordinator; no authority change) | Coordinator | — |
| RD-08 | **Contract source of truth for RF-02.** TypeScript and Zod in `src/workflow/` are authoritative for workflow, stage and LLM transport (ADR 0004/0005). `api/` must derive from these schemas instead of hand-copying them. The external OpenAPI file stays authoritative for `api/`. | ACCEPTED (amended): `api/` keeps tolerant readers, and a consumer contract test enforces compatibility with `src/workflow` producers | Coordinator | — |
| RD-09 | **Proceed through all phases.** The owner instructed on 2026-12-07 to continue until every phase is complete with tests passing, test-first. RF-01 is accepted. Open owner decisions RD-01…RD-05 are taken provisionally in the ADR-conforming direction (TypeScript; Bifrost as an adapter behind `server/model-gateway.ts`; LangSmith export off by default; advisory-only Supervisor; `main` untouched), and each choice stays reversible. | ACCEPTED | Owner instruction; coordinator applies | — |
| RD-10 | **Knowledge propagation vs Product Impact ownership.** After `feat/2.0-backend` merged (`5d7477f`), two propagation paths exist on `develop`. They are not duplicate domain models. Both derive artifact causality from `upstreamOf` in `src/workflow/propagation.ts`, which is the single authority. `src/workflow/impact*.ts` and `server/impact*.ts` own the **read-only, derived** Product Impact trace (never stored, never inferred). `server/knowledge/` owns the **write-side, event-driven** stale marking and backfill proposals over versioned knowledge nodes (RF-08). Neither imports the other. `upstreamOf` in `src/workflow/lifecycle.ts` is the unrelated Studio stage graph (ADR 0003). Enforced by `tests/boundaries.test.ts` ("one causality authority"). | ADOPTED (coordinator; no authority change, reversible) | Coordinator, from the RF-00 re-verification of 2026-12-08 | — |
| RD-11 | **`packages/db` while ADR 0007 is Proposed.** `packages/db` (PostgreSQL + Drizzle), `docker-compose.yml` and migrations reached `develop` through direct pushes (`c034d7d`, `bab3399`). No runtime code imports it, and SQLite stays authoritative. Until the owner accepts ADR 0007 it is **experimental and dormant**: not a required check, not wired into `server/` or `api/`, and its live suite stays opt-in (`RUN_PG_TESTS=1`). The opt-in was not enforced under `bun test` and is now fixed and guarded by `packages/db/tests/live-gating.test.ts`. | ADOPTED (coordinator; does not decide ADR 0007) | Coordinator; ADR 0007 acceptance stays with the owner | Wiring `packages/db` into any runtime path |

## Proposed ADRs for the open owner decisions (2026-12-08)

| Decision | ADR (Proposed) | Current state |
| --- | --- | --- |
| RD-02 runtime language | [ADR 0008](../../docs/adr/0008-typescript-langgraph-orchestration.md) (storage side: owner's [ADR 0007](../../docs/adr/0007-postgresql-drizzle-storage-and-etl.md)) | Implemented provisionally (RF-06) |
| RD-03 Bifrost | [ADR 0009](../../docs/adr/0009-bifrost-transport-behind-gateway.md) | Implemented, off by default (RF-04) |
| RD-04 trace export | [ADR 0010](../../docs/adr/0010-trace-export-policy.md) | Implemented, export off until approved |
| RD-05 Supervisor and runtime agents | [ADR 0011](../../docs/adr/0011-advisory-runtime-supervisor.md) | Not activated |
| RD-01 push and merge rules | No ADR: a repository setting | Owner to configure branch protection |

## Owner decisions recorded (2026-12-08)

The owner, in this session, confirmed ADR 0011 and accepted ADRs 0008, 0009 and 0010.

| Decision | Status |
| --- | --- |
| RD-02 runtime language | **ACCEPTED** (owner, 2026-12-08): [ADR 0008](../../docs/adr/0008-typescript-langgraph-orchestration.md) |
| RD-03 Bifrost transport | **ACCEPTED** (owner, 2026-12-08): [ADR 0009](../../docs/adr/0009-bifrost-transport-behind-gateway.md); still off by default |
| RD-04 trace export | **ACCEPTED** (owner, 2026-12-08): [ADR 0010](../../docs/adr/0010-trace-export-policy.md); export stays off until the deployment flag and a LangSmith project are set |
| RD-05 Supervisor and runtime agents | **ACCEPTED** (owner, 2026-12-08): [ADR 0011](../../docs/adr/0011-advisory-runtime-supervisor.md); nothing activated; `03-graphs.md` and `02-authority.md` revisions outstanding |
| RD-01 push and merge rules | Branch protection on `main` set at the owner's instruction (see the build log) |
