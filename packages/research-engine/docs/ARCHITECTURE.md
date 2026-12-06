# sensai-uiux Architecture

## Status

| Area | State |
|---|---|
| Plan | [`plans/v2/PLAN.md`](../plans/v2/PLAN.md), committed `561e52d` |
| B0 reference study | **Done**: see [Reference patterns](#reference-patterns) |
| B1 control documents | Done |
| B2 plugin skeleton | Done: `claude plugin validate` passes, and the plugin loads with 1 command, 2 skills, 2 agents and 3 hooks |
| B3 M0 vertical slice | Built. See the M0 gate in `plans/STATE.md` |
| B4 fixtures and eval | sentinel-cyber and butler fixtures; `bun run eval` |

This document describes what exists. Planned items are marked as planned. The decisions behind M0 are in [ADR 0001](adr/0001-m0-deterministic-validation.md).

## Components (as built)

| Path | Responsibility |
|---|---|
| `src/schemas/` | zod source of truth: `ResearchContext`, `EvidenceItem`, `ReviewRecord`, `FeedbackEvent`, `Checkpoint`. Objects are closed. |
| `src/intake/` | Lists missing critical fields and classifies the research type by keywords. It never guesses. |
| `src/validate/` | Brief structure and claim checks, evidence resolution, lineage, and re-validation of the review log |
| `src/review/guard.ts` | Independent-review guard: self-review, author mismatch, approval of invalid artifacts, permitted artifacts |
| `src/governance/` | Canonical identities and the human-approver check |
| `src/feedback/` | Append-only fast-loop events, with supersession |
| `src/state/` | Numbered checkpoints. JSONL logs are hashed by prefix. Resume refuses corrupt, foreign or stale state. |
| `src/eval/` | Runs the golden slice and the seeded bad cases against throwaway copies, then writes an eval card |
| `src/cli/` | Thin CLIs and the three hooks. Usage is defined once in `usage.ts` and checked against the docs by a test. |

### Hooks

| Event | Script | Effect |
|---|---|---|
| PreToolUse (`Write\|Edit\|MultiEdit\|NotebookEdit\|Bash`) | `hook-guard.ts` | Exits 2 on a direct edit to `research/**/*.jsonl` or `.checkpoints/`. Paths are normalised and compared case-insensitively. Bash is checked best-effort, on write targets only. |
| PostToolUse (`Write\|Edit\|MultiEdit`) | `hook-validate.ts` | Exits 2 on a validation error, or when the validator crashes, for a research path |
| Stop | `hook-stop.ts` | Exits 2 if a complete project written this session fails validation. The session list lives outside the repo. Projects still in intake, and untouched projects, are skipped. Skipped when `stop_hook_active` is set. |

Kill switch: `SENSAI_UIUX_HOOKS_DISABLED=1`.

### Not yet built

- JSON Schema export with a drift check (P14). Planned for M4.
- Session and metacognitive loops (M2, M3).
- Memory stores (`memory/`).

## Reference patterns

Studied 2026-12-04, read-only through `gh api`:

- `sensai-0x0/butlerv1` @ `develop` (`2a9da24`)
- `sensai-0x0/sentinel-cyber` @ `main` (`f873e24`)

No application code was copied.

### Adopted

| # | Pattern | Source | How sensai-uiux applies it |
|---|---|---|---|
| P1 | **Makers never grade their own work.** Agent files name their write scope and who checks them. Checkers are read-only. | sentinel `CLAUDE.md` subagent table; `docs-and-plans.md` | `research-author` writes. `independent-reviewer` is read-only (`Read, Grep, Glob, Bash`). `review/guard.ts` rejects a `ReviewRecord` whose `reviewer == author`. |
| P2 | **Agents propose, humans approve.** Approval refuses agent identities (`agent:*`, `subagent:*`, `claude*`, `hook:*`). | butler `memory-governance.md`; `butler-memory-curation` | Every knowledge or methodology candidate is stored as `status: proposed`. Promotion needs a human `approved_by` that fails the agent-identity pattern. |
| P3 | **Authority order.** Accepted decision > verified code and tests > approved docs > approved memory > hypothesis. Contradictions are surfaced, never resolved silently. | butler `memory-governance.md` | Copied into `docs/MEMORY.md`. Retrieval returns an authority tier with each item. |
| P4 | **Separate memory domains that never share storage.** | butler `.agents/memory/AGENTS.md` (product / engineering / supervisor) | Participant research data (`research/<project>/`), engineering memory (`memory/engineering/`), methodology (`memory/methodology/`). Each record carries type, scope, authority, lifecycle and provenance. |
| P5 | **Append-only history; corrections supersede.** One active version per key. | butler supervisor rule; `butler-memory-curation` | The feedback log is JSONL and append-only. Changes use `supersedes: <id>`. |
| P6 | **Evidence pointers are required.** A candidate needs at least one `kind:ref` (`experience`, `test`, `commit`, `file`, `doc`, `human`). | butler curation policy | `EvidenceItem.source` uses the same typed pointer. Claims without a resolvable evidence id fail validation. |
| P7 | **Deterministic reflection heuristics** (fail-then-pass → regression; a guard denial seen 2 or more times → pitfall; a command failure seen 2 or more times → pitfall). Model output never counts as verification. | `butler-session-reflection`; supervisor rule | The session loop uses table-driven heuristics first. LLM judgement only adds candidates and never verifies. |
| P8 | **Regressions get a guard test**, and only then a knowledge candidate. | `butler-regression-learning` | A fixed research-quality bug becomes a golden-fixture case before any methodology candidate is filed. |
| P9 | **A PostToolUse validator returns exit 2** so the agent fixes data before it moves on. | sentinel `validate-data.sh` | The planned `hooks/validate-artifact` checks schema and evidence on writes under `research/**`. |
| P10 | **Hook lifecycle for capture:** PostToolUse captures metadata only, SessionEnd hands off reflection, Stop reminds about untested edits. A kill switch exists. | butler `settings.json` and `.claude/hooks/*` | M0: PreToolUse history guard, PostToolUse validator and Stop sweep. Session capture and reflection come in M2 and M3. Kill switch: `SENSAI_UIUX_HOOKS_DISABLED=1`. |
| P11 | **Honest status.** A skill whose tooling isn't built says so and stops. It never simulates, estimates or narrates results. | sentinel `evals.md`, `docs-and-plans.md`; butler `evaluation-engineer` | A rule in `rules/evidence.md`. Eval reports are written only from real run output. |
| P12 | **Eval gates:** absolute gates need no statistics. Relative claims need a paired comparison against the baseline. Never delete a failing case to pass. Every run writes a card (commit, hashes, metrics). | sentinel `evals.md`; butler eval exit-2 on a >0.05 regression | `evals/BASELINE.md` plus eval cards. The M0 gates are absolute: rejects bad briefs, citation validity 100%, self-review rejected. |
| P13 | **Frozen, versioned golden sets.** Changing one needs a reviewer and a reason. | sentinel `evals.md` | `fixtures/{sentinel-cyber,butler}/` are versioned, and edits need independent-reviewer sign-off. |
| P14 | **One source of truth for each contract**, with mirrors tested against it. Owned objects reject unknown fields. | sentinel `wire-contract.md` | The zod schemas in `src/schemas/` are the source of truth. Objects are closed (`z.strictObject`). A JSON Schema export with a drift check is planned for M4. |
| P15 | **Docs layout:** decisions in `docs/adr/NNNN-*` (superseded, never rewritten), plans in `plans/`, and an architecture doc that describes what exists now. | sentinel `docs-and-plans.md` | Adopted as-is. |
| P16 | **Tool-agnostic instructions in `AGENTS.md`**, imported by `CLAUDE.md` (`@AGENTS.md`). | sentinel `CLAUDE.md`, `.agents/README.md` | Root `CLAUDE.md` imports `AGENTS.md`, and Claude-specific notes go below the import. |
| P17 | **Fast-loop decision capture:** record choices between real alternatives, plus reversals with reasons. | butler `butler-intel decide` | `FeedbackEvent { loop: "fast", kind: "decision" \| "reversal" \| "correction" \| "outcome" }`. |

### Rejected or deferred

| Pattern | Source | Why not (yet) |
|---|---|---|
| PostgreSQL engineering-memory store and Python CLI | butler `engineering-intelligence` | Too heavy for a plugin. M0 uses JSONL files and Bun scripts. Revisit if cross-project retrieval needs it (M3). |
| Touch ID / Swift-only approval | butler supervisor | Platform-specific. An approval is a human-run command recorded with the OS user, and agent identities are refused. |
| Branch-policy git guard and sensitive-data push guard | butler `branch_policy.py`, sentinel `guard-*.sh` | Useful, but they guard the repo, not the plugin's product. Deferred to M4 hardening. |
| Rust/Python dual mirrors | sentinel UDM | There is one language (TypeScript). The JSON Schema export is the only mirror. |
| `.claude/rules` symlinks to `.agents/rules` | sentinel | A plugin ships `rules/` directly. No second tool needs it yet. |
| LLM-judge calibration (κ ≥ 0.7) | sentinel `evals.md` | No LLM judge in M0, where all gates are deterministic. Required before any LLM judge gates anything (M4). |

### Vocabulary note

Sentinel bans "fast loop" in its own domain (ADR 0010). That rule doesn't apply here. sensai-uiux keeps the three loop names from the v2 brief: **fast loop**, **session loop** and **metacognitive loop**. Each loop has a single spelling everywhere: `"fast" | "session" | "metacognitive"` in data and code.
