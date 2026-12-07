# Refactor programme — active plan and phase register

This is the single active register for the Userly engineering transition. The governing brief is [`agents/MASTER_PROMPT_v0.3.md`](../../agents/MASTER_PROMPT_v0.3.md). Its phases are numbered **RF-00 … RF-10** so they cannot be confused with other programmes (see [naming](#naming)). Decisions are recorded in [DECISIONS.md](DECISIONS.md). Each phase has a handoff record in this directory.

States: `BLOCKED`, `READY`, `ACTIVE`, `REVIEW`, `ACCEPTED`. A phase becomes ACCEPTED only with evidence and owner acceptance.

## Phase register

| Phase | Title | State | Branch | Record | Blocked by |
| --- | --- | --- | --- | --- | --- |
| RF-00 | Preserve and baseline | **ACCEPTED** (two exceptions) | `chore/refactor-baseline` → PR #1 | [phase-00-baseline.md](phase-00-baseline.md) (re-verified 2026-12-08: RD-10, RD-11) | Exceptions: `develop` protection (`main` protected 2026-12-08), other worktrees' dirty state |
| — | Repair: LLM backend wiring | **ACCEPTED** on evidence | `fix/restore-llm-backend-wiring` → PR #2 | [STATE.md verification](../STATE.md#verification), ledger GC-0011 | — |
| RF-01 | Reconcile architecture and instruction ownership | **ACCEPTED** (owner instruction to proceed, 2026-12-07) | `docs/architecture-reconciliation` → PR #3 | [phase-01-reconciliation.md](phase-01-reconciliation.md) | — |
| RF-02 | Integrated data model and contracts | **ACCEPTED** on evidence | `feat/integrated-contracts` | [phase-02-contracts.md](phase-02-contracts.md) | — |
| RF-03 | Backend ownership and ports | **ACCEPTED** on evidence | `refactor/backend-boundaries` | [phase-03-ports.md](phase-03-ports.md) | — |
| RF-04 | Model gateway (Bifrost) | **ACCEPTED** on evidence (live smoke deferred to staging) | `feat/model-gateway-bifrost` | [phase-04-gateway.md](phase-04-gateway.md) | — |
| RF-05 | Frontend contract alignment | **ACCEPTED** on evidence | `refactor/frontend-contracts` | [phase-05-frontend.md](phase-05-frontend.md) | — |
| RF-06 | Deterministic LangGraph | **ACCEPTED** on evidence | `feat/langgraph-runtime` | [phase-06-graph.md](phase-06-graph.md) | — |
| RF-07 | Processing capabilities | **ACCEPTED** on evidence (Supervisor deferred: RD-05) | `feat/langgraph-processing` | [phase-07-capabilities.md](phase-07-capabilities.md) | — |
| RF-08 | Knowledge and contextual intelligence | **ACCEPTED** on evidence (contextual intelligence disabled by default) | `feat/product-intelligence-propagation`, `feat/contextual-intelligence` | [phase-08-knowledge.md](phase-08-knowledge.md) | — |
| RF-09 | Metacognition and improvement | **ACCEPTED** on evidence (LLM judges deferred: RD-04) | `feat/governed-agent-improvement` | [phase-09-improvement.md](phase-09-improvement.md) | — |
| RF-10 | Integrated verification and release | **ACCEPTED**: released to `main` by the owner (PRs #14, #17 and #24); `develop` protection and Bifrost/LangSmith smoke still open | `release/userly-refactor-validation` | [phase-10-release.md](phase-10-release.md) | — |

## Naming

| Prefix | Meaning | Source |
| --- | --- | --- |
| `RF-00…RF-10` | Phases of this programme | `agents/MASTER_PROMPT_v0.3.md` |
| `G01–G05` | **Runtime research gates**, reserved | `src/workflow/machine.ts:27`, `.archive/active-plan/spec/hook-gates.md` |
| `LLM-BE-00…13` | Archived backend LLM PRD (also cited as "BE-00–BE-12") | `plans/.archive/backend/userly-llm-phases/` |
| `LLM-FE-00…12` | LLM frontend programme | `llm/frontend/userly-llm-frontend/` |
| `D2-BE-*` / `D2-FE-*` | Design 2.0 phases (numbering is git-cleanup D3) | `plans/design-2.0/` |
| `BF-00…08` | Bifrost workstream (input to RF-04) | `refactorv0.2/` |
| `GC-W0…W6`, `GC-G1…G9`, `GC-NNNN`, `D1…D7` | Git-cleanup waves, verification gates, ledger entries and decisions | `plans/git-cleanup.md` |
| `RD-NN` | Refactor decisions | [DECISIONS.md](DECISIONS.md) |

Existing documents keep their own numbering. These prefixes are used only when cross-referencing them from this programme.

## Plan catalogue

| Disposition | Documents |
| --- | --- |
| **Active** | `agents/MASTER_PROMPT_v0.3.md`; this directory; `plans/STATE.md`, `plans/GAPS.md`; `plans/git-cleanup.md` and its ledger; ADRs `docs/adr/0001`–`0006`; `agents/metacogna/architecture/ADR-004-reflective-self.md` (option B); `.agents/rules/state-execution.md`; `.archive/active-plan/` (research-product specification, G01–G05 policy, `$ux-*` skills) |
| **Active input, subordinate to RF-04** | `refactorv0.2/BIFROST-INTEGRATION.md`, `refactorv0.2/MASTER_PROMPT.md` (its push clause is overridden; see RD-01) |
| **Requirements reference, absorbed** | `agents/langgraph-design/LANGGRAPH.md` (cited by RF-06); `agents/metacogna/` architecture set (cited by RF-09) |
| **Superseded by the master prompt** | `agents/REFACTOR-MASTER.md`, `agents/REFACTOR-MASTERv0.2.md`, `agents/metacogna/MASTER_PROMPT.md` (RF-MASTER 0.7), `agents/langgraph-design/LANGGRAPH_RULES.md`, `agents/metacogna/FINAL_ARCHITECTURE.md` |
| **Duplicates or placeholders (kept, not authoritative)** | `agents/langgraph-design/ARCHITECTURE.md` (byte-identical to `LANGGRAPH.md`); empty `agents/AGENTS.md`, `LANGGRAPH_SYSTEM.md`, `LANGRAPH_DETAIL.md`; placeholder `agents/agent-registry.yaml`; `agents/ux-researcher/{CLAUDE,SUPERVISOR,README}.md` (older copies of `.archive/active-plan/`) |
| **Completed or historical** | LLM-BE PRD (done to BE-12); LLM-FE programme (merged `9b15d2f`, verified after the wiring repair); `agents/README.md`, `agents/SUGGEST-SEQUENCE.md` (owner notes) |

No files were moved or deleted to apply this catalogue.
