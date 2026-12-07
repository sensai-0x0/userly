# Git consolidation — interaction ledger

Append-only record of every interaction with [git-cleanup.md](git-cleanup.md). The plan states intent; this file states what actually happened.

**Do not edit or delete an existing entry.** Correct a mistake with a new entry that references the one it supersedes. Do not rewrite the plan to match an outcome — record the outcome here instead.

## Rules

- One entry per interaction: observation, decision, action, verification, abort or correction.
- Record SHAs before and after. Never write "same as before".
- Reference the plan section and wave.
- Record the commands run, the result, and where the evidence lives.
- A wave is not complete until its gate evidence is recorded here.
- No secrets, credentials, tokens or participant data.

## Entry template

```markdown
### GC-0000 — YYYY-MM-DDTHH:MM±HH:MM — <actor> — <wave/section>

- **Type:** observation | decision | action | verification | abort | correction
- **Refs:** before → after
- **Action:** what was done, or what was observed
- **Result:** outcome, including failures
- **Evidence:** command, output location or file
- **Next:** the next required interaction
```

## Entries

### GC-0001 — 2026-12-07T16:38+10:30 — opencode (DeepSeek V4.1 Flash) — plan creation

- **Type:** action
- **Refs:** `develop` `31e773a`; `main` `87c9ffa`; `origin/main` `31e773a`; `origin/develop` `d796ad7`
- **Action:** Created `plans/git-cleanup.md` and this ledger after analysing refs, worktrees, unmerged commits, merge-tree conflicts, stashes and unreachable objects. The plan file had been referenced by the owner but did not exist on disk or on any branch.
- **Result:** Plan is WIP. No ref, index, worktree or branch was modified. Both files are untracked; nothing was staged or committed.
- **Evidence:** `git merge-tree --write-tree develop <sha>` for each unmerged ref; `git worktree list --porcelain`; `git status` in all worktrees; `git fsck --unreachable --no-reflogs`; `git stash list`.
- **Next:** Owner review of §13 decisions D1–D7. Wave 0 requires explicit authorisation.

### GC-0002 — 2026-12-07T16:38+10:30 — opencode — §3, §4

- **Type:** observation — concurrent mutation
- **Refs:** `develop` `d796ad7` → `31e773a`; `main` `6040674` → `87c9ffa`; `origin/main` `f47472d` → `31e773a`; `feat/dark-mode` `94e30c6` → `be80935`; primary worktree gained staged gateway changes and untracked `server/model-gateway.ts`
- **Action:** Compared two snapshots taken minutes apart in the same session.
- **Result:** Another session is committing and merging in the primary worktree. The plan's SHA table is a snapshot, not a pin. `develop` now equals `origin/main` and is 5 ahead of `origin/develop`; `main` is 3 README-only commits behind `develop`.
- **Evidence:** First snapshot at ~16:29 ACDT and re-baseline at ~16:36 ACDT; `git reflog` in the primary worktree.
- **Note:** Commit author dates and reflog wall-clock times in this repository are inconsistent (entries dated 11:xx–13:xx describe changes first observed at 16:3x). Order events by reflog sequence and SHA, not timestamp.
- **Next:** Any execution must run §2 immediately beforehand and append a fresh entry.

### GC-0003 — 2026-12-07T16:38+10:30 — opencode — §3

- **Type:** observation — topology
- **Refs:** as listed in §3
- **Action:** Classified every local and remote ref with `git merge-base --is-ancestor`, `git rev-list --left-right --count` and `git cherry`.
- **Result:** Six refs hold unique work (`feat/dark-mode`, `feat/new-project`, `feat/2.0-backend`, `codex/ci-gates`, `feat/settings`, `codex/llm-userly-front`). Eleven feature refs are already contained in `develop`; four of those are duplicate pointers to the same commit as another ref, and `main` is an ancestor of `develop`. All feature refs are local-only: `refs/remotes` contains only `origin/main`, `origin/develop` and `origin/HEAD`. No branch is published, so rebasing local feature refs is currently safe.
- **Evidence:** `git rev-list --left-right --count`; `git cherry -v develop <ref>`; `git for-each-ref refs/remotes`.
- **Next:** Re-check publication status in §2 before every rebase. If a feature ref is published, switch that wave to merge-only.

### GC-0004 — 2026-12-07T16:38+10:30 — opencode — §7

- **Type:** observation — conflict matrix
- **Refs:** `develop` `31e773a` vs each unmerged ref
- **Action:** Ran `git merge-tree --write-tree` for each candidate; no merge was performed.
- **Result:** `feat/dark-mode` and `feat/new-project` are clean. `feat/2.0-backend` has 1 conflict (`build-log.md`). `codex/ci-gates` has 2 (`build-log.md`, `plans/GAPS.md`). `feat/settings` has 17, across navigation, stage HTTP, gateway server files and ledger files. `codex/llm-userly-front` has 8, including add/add on `src/workflow/llm-http-contracts.ts`.
- **Evidence:** merge-tree output summarised in §3.1 and §7; no working tree changes.
- **Next:** Treat `feat/settings` and `codex/llm-userly-front` as semantic reconciliations, not textual merges. Both are blocked by D1/D2.

### GC-0005 — 2026-12-07T16:38+10:30 — opencode — §4, §10

- **Type:** observation — worktree state
- **Refs:** twelve worktrees; three snapshot tags
- **Action:** Counted dirty and untracked files in every worktree and compared existing backup tags.
- **Result:** Two worktrees are clean and removable (`1c11`, `research-engine-merge`). Two are clean but needed for pending waves (`73d3`, `863c`, plus `userly-frontend-llm`). Six have uncommitted work, including the primary worktree, `1a9c`, `7b2c`, `llm-00`, `userly-dark`, `design-update` and `providers`. `design-update` and `providers` are locked by live Claude sessions. Existing tags `backup/pre-consolidation-*` were created at 11:17 and predate the current dirt.
- **Evidence:** `git status --porcelain` per worktree; `git worktree list --porcelain`; `git tag --list`.
- **Next:** Wave 0 must refresh snapshots before any worktree is removed or reset. Removal of locked worktrees requires the owning session to end first.

### GC-0006 — 2026-12-07T16:38+10:30 — opencode — §4, §9

- **Type:** observation — stash and unreachable objects
- **Refs:** `stash@{0}`; 16 unreachable commits
- **Action:** Inspected `git stash list`, `git stash show --stat` and `git fsck --unreachable --no-reflogs`.
- **Result:** `stash@{0}` is on `codex/llm-userly-front` and holds 30 files (+388/−151), including `src/workflow/machine.ts`, `questions.ts` and workflow lifecycle tests. It is not on any branch and must be triaged before Wave 5 or branch deletion (D5). The 16 unreachable commits are earlier versions of commits now reachable through branch heads (for example `e680bb9e` ↔ `be80935`, `d95614d2` ↔ `c95abd7`) plus stash/index remnants. No tag is the sole reference to unique work, but the trees are not identical, so the current branch head must be confirmed as the intended successor before GC.
- **Evidence:** `git stash show --stat`; `git fsck --unreachable --no-reflogs`; `git log -1 --format=%s` per unreachable SHA.
- **Next:** Do not run `git gc --prune=now` or expire the reflog during this cleanup.

### GC-0007 — 2026-12-07T16:38+10:30 — opencode — §13

- **Type:** decision — registered, not taken
- **Refs:** none
- **Action:** Raised seven blocking decisions (D1–D7) in the plan.
- **Result:** Open. D1 (gateway ownership) blocks all merges in the primary worktree and therefore Waves 1–5 unless a dedicated integration worktree is used; D2 (canonical LLM HTTP contract) blocks Wave 5; D3 (Design 2.0 backend numbering) blocks Wave 2; D4 (interview work) and D5 (stash) block worktree retirement; D6 blocks Wave 1's `feat/new-project` rebase; D7 blocks all push activity.
- **Evidence:** §13 of the plan.
- **Next:** Owner records a decision as a new ledger entry, then updates §13's owner/status in a plan edit recorded by a subsequent entry.

### GC-0008 — 2026-12-07T16:45+10:30 — opencode — §3, §4, §7, D1

- **Type:** observation — snapshot superseded
- **Refs:** `develop` `31e773a` → `cffa640`; `main` `87c9ffa`; `origin/main` `31e773a`; `MERGE_HEAD` `6fd3b4c`; `stash@{0}` unchanged
- **Action:** Re-checked the primary worktree after writing the plan.
- **Result:** The concurrent session committed the gateway reconciliation as `cffa640` ("Keep the model gateway behind the catalogue runtime", `server/model-gateway.ts` +205) and immediately began `git merge codex/llm-userly-front` on `develop`. The merge is unresolved with exactly the eight conflicts predicted in GC-0004: `build-log.md`, `scripts/export-contracts.ts`, `RuntimeWorkspace.tsx`, `StageWorkspace.tsx`, `StudioConnect.tsx`, `runtime-client.ts`, `stage-client.ts`, and add/add `src/workflow/llm-http-contracts.ts`. `develop` is `cffa640`; `main` is `87c9ffa`; remote refs are unchanged.
- **Result (plan impact):** D1 is materially addressed by `cffa640` pending owner confirmation. D2 is **not** resolved — the add/add contract is being merged without a named canonical side. Wave 5 is running out of order and before its gates. §3, §4 and D1 are stale; the plan header carries a superseded banner.
- **Evidence:** `git rev-parse MERGE_HEAD` = `6fd3b4c`; `git diff --name-only --diff-filter=U`; `git show --stat cffa640`; `git rev-parse refs/heads/develop`.
- **Next:** Do not start, resume or verify another wave while `MERGE_HEAD` exists. The owning session must finish or `git merge --abort` first. Afterwards, re-run §2, refresh §3/§4, record D2, and only then continue with Wave 1.

### GC-0009 — 2026-12-07T16:47+10:30 — opencode — §7 Wave 5, GC-0008

- **Type:** observation — supersedes the conflict count in GC-0008, not its conclusion
- **Refs:** `develop` `cffa640`; `MERGE_HEAD` `6fd3b4c`; zero unmerged paths
- **Action:** Re-checked the in-progress merge.
- **Result:** All eight conflicts are staged; `git diff --diff-filter=U` is empty. `MERGE_HEAD` still exists, so the merge is **not** committed and `develop` has not advanced past `cffa640`. Resolution quality and gates are unverified.
- **Evidence:** `git rev-parse MERGE_HEAD` = `6fd3b4c`; `git diff --name-only --diff-filter=U` returned nothing; `refs/heads/develop` = `cffa640`.
- **Next:** Wait for the merge commit, then verify it against G1–G5 and G7 before accepting Wave 5 as landed. If the commit is made without those gates, record it as landed-unverified rather than complete.

### GC-0010 — 2026-12-07T21:10+10:30 — Claude Code — §2, §3, §4, §7 Wave 5, D2, D5, D7

- **Type:** observation — re-baseline for refactor Phase 00; supersedes the ref snapshot in GC-0008/GC-0009
- **Refs:** `develop` = `origin/develop` = `539d8db`; `main` = `origin/main` = `31e773a`; merge `9b15d2f` (parents `cffa640`, `6fd3b4c`); `stash@{0}` `9563913` unchanged
- **Action:** Read-only re-run of §2 from the `refactor` worktree (now on `chore/refactor-baseline` from `develop`). Byte-compared the primary checkout against `git archive develop`, wrote and restore-tested an off-Git snapshot of its untracked work, and ran every suite.
- **Result:** The Wave 5 merge was committed as `9b15d2f` without its gates. It is landed-unverified **with regressions**: root unit tests pass 157/176 on `develop` against 110/110 on `6fd3b4c`, and Chrome Playwright passes 32 and fails 5 (all in `llm-stream.spec.ts`). D2 therefore remains open and is now a correctness blocker. The 7 local-only commits are unchanged (§3.1). The primary checkout has 18 uncommitted, byte-identical moves, one true deletion (`docs/Butler  Your work, one step ahead.pdf`), a modified `.gitignore` and untracked `agents/`/`refactorv0.2/` material. `main` and `develop` have no branch protection.
- **Evidence:** [plans/refactor/phase-00-baseline.md](refactor/phase-00-baseline.md); snapshot `../backups/phase00-20261207/` with `SHA256SUMS`.
- **Next:** The owner decides the PDF, the moves, the untracked material, Wave 0 tags, D7 and branch protection. Do not start Wave 1 until other worktrees' status is re-checked (§4) by a session that can inspect them.

### GC-0011 — 2026-12-07T22:00+10:30 — Claude Code — §7 Wave 5, D1, D2

- **Type:** correction — repairs the `87c9ffa` collapse; D2 resolved by evidence
- **Refs:** `develop` `0c8bf43` (PR #1, Phase 00); branch `fix/restore-llm-backend-wiring`
- **Action:** Replayed `87c9ffa` with `git merge-tree` (parents `286cf13` A2/A3, `d796ad7` BE; base `6040674`). The collapse had resolved `server/http.ts`, `start.ts` and `stage-service.ts` to the A2/A3 side and `stage-executor.ts` to the BE side. Rebuilt the four files as BE plus A2/A3's own hunks, keeping both features.
- **Result:** D2 is resolved by evidence. `develop` already carries the backend's `src/workflow/llm-http-contracts.ts` (blob `18cef9f`, as in `94e30c6`), and with the server rewired both the backend and frontend suites pass: unit 181/181 (5 new policy tests), Chrome 37 passed with 1 opt-in skip. D1 is confirmed: the catalogue runtime (`cffa640`) and the BE gateway coexist. Wave 5 moves from landed-unverified to verified once this fix merges.
- **Evidence:** `plans/STATE.md` verification row "LLM backend wiring restored"; strict `tsconfig.server.json` check clean.
- **Next:** Merge the fix PR to `develop`. Waves 1–4 still need §4 re-checked in the owning worktrees.

### GC-0012 — 2026-12-08 — Claude Code — merge `feat/2.0-backend` into `develop`

- **Type:** merge, authorised by the owner ("merge straight into develop"), with no PR
- **Refs:** `develop` `e0e0cd5`, plus `feat/2.0-backend` `4e10a48` (base `4c0b091`, 9 commits), merged on local branch `merge/2.0-backend-into-develop`
- **Action:** Resolved 9 conflicts keeping both sides, never one side wholesale:
  - `server/http.ts`, `start.ts` and `src/workflow/http-contracts.ts`: kept `develop`'s readiness, LLM routes and model catalogue, and added the Product Impact routes as a trailing `impact` options argument.
  - `server/stage-sqlite-store.ts`: kept both imports.
  - `package.json` and `scripts/export-contracts.ts`: kept both scripts and contracts.
  - `docs/CONTRACTS.md`: kept both sets of rows.
  - `plans/design-2.0/PROMPT.md`: same text; kept the unindented copy.
  - Build log: `develop`'s file with the 8 backend entries appended.
- **Integration fixes:**
  - Impact intelligence now uses its own narrow `ImpactIntelligenceProvider`, because `develop`'s `GenerationProvider` is bound to Studio tasks. The server passes none (deterministic answers), and routing through the ADR 0006 gateway is a follow-up.
  - `tests/restore-rehearsal.test.ts` (RF-10) now also covers the `workflow` component (versioned in v1.1 phase 2) and the new `outcomes` component.
- **Result:** root unit 353/353, `api/` 92/92 with the 33-path contract check, both typechecks (including strict `tsconfig.server.json`), contract and OpenAPI exports, and Chrome 39 passed with 1 opt-in skip.
- **Observation:** `develop`'s build log no longer contains the 2026-12-07 Codex entry "Research engine and runtime ownership", which the merge base had. It was not restored here. The owner should decide whether to restore it.

## 2026-12-08 · Claude · merge `develop` into `feat/2.0-agent-interview`

- **Owner instruction:** merge `develop` and route the interviewer through the gateway, to update LangSmith.
- **Branches:** `feat/2.0-agent-interview` was built from `feat/2.0-backend` (`4c0b091`), which `develop` already contains. `develop` was at `77f1443` when merged (82 commits ahead of the base). It moved from `f313279` during the work, when PR #18 landed.
- **Conflicts (10, all resolved by hand):** `package.json` (union of dependencies), `bun.lock` (regenerated from `develop`'s lockfile plus `dotenv`), `server/{http,start,stage-service,stage-store}.ts` (both sides kept; the interview service is a trailing `createWorkflowServer` parameter), `src/research/stage-client.ts` (`develop`'s resumable streams plus per-call timeouts), `tests/browser/support/e2e-api.ts` (fixture listener plus interview), `plans/STATE.md` and the build log (both kept).
- **No worktree, branch or stash was touched** other than this worktree's own branch.

### GC-0013 — 2026-12-08 — Claude Code — merge `feat/2.0-frontend` into `develop`

- **Type:** merge, authorised by the owner ("do that and then merge with develop")
- **Refs:** `develop` `4c3a7fd`, plus `feat/2.0-frontend` `9a54905` (FE-00…FE-07, 8 commits), merged on local branch `merge/2.0-frontend-into-develop`
- **Action:** One conflict, in the append-only build log. Resolved as `develop`'s file with the 8 frontend entries appended. Every other file merged cleanly, including `develop`'s Bifrost changes alongside the impact routes.
- **Result:** root unit 451/451, both typechecks, Chrome 64 passed with 1 opt-in skip, `api/` 92/92 with the 33-path contract check, contract and OpenAPI exports, and the production build (main bundle 379.55 kB, impact chunk 41.09 kB).
- **Second merge:** PR #27 (agent interview and system-aware light and dark themes) landed while the checks ran, so the latest `develop` (`80094ef`) was merged in before pushing. The conflicts kept both sides: `styles.css` imports both new sheets, the browser test API wires both the outcome service and the interview service, and the design state table, this ledger and the build log keep both entries. A dark-theme axe test now covers the recorded trace.

### GC-0014 — 2026-12-08 — Claude Code — delete merged session branches

- **Type:** branch cleanup, authorised by the owner ("Do it")
- **Refs:** local only: `design-updates` (`4c0b091`), `feat/2.0-backend` (`4e10a48`), `merge/2.0-backend-into-develop` (`5d7477f`), `feat/2.0-frontend` (`9a54905`), `merge/2.0-frontend-into-develop` (`62bc0a6`)
- **Action:** Each branch was created in this session, fully merged into `develop` (`git branch --merged develop`), and not checked out in any worktree. Deleted with `git branch -d`, which refuses unmerged branches.
- **Result:** All five are deleted locally. `origin/feat/2.0-backend` on GitHub was left in place. No other worktree, branch or stash was touched.

### GC-0015 — 2026-12-08 — Claude Code — prune and tidy merged branches and worktrees

- **Type:** cleanup, authorised by the owner ("prune and tidy up merged branches and worktrees")
- **Rule applied:** only refs fully merged into `origin/develop` (`e5943b8`) were removed. Nothing locked by a live session, checked out in a worktree, or holding uncommitted work was touched. No PRs were open.
- **Worktrees:**
  - Pruned the stale `userly-dark` entry; its directory no longer existed.
  - Removed three merged, clean Codex worktrees without `--force`: `1c11` (detached `94e30c6`), `research-engine-merge` (detached `f47472d`) and `userly-frontend-llm` (`codex/llm-userly-front`).
  - Git refused `llm-00` and `1a9c`, which hold modified or untracked files, so both were kept.
- **Local branches:** deleted 35 merged branches with `git branch -d`, which refuses unmerged ones.
- **GitHub branches:** deleted 21 merged branches. `feat/2.0-agent-interview` and `feat/bifrost-data-flow` were kept because live sessions have them checked out.
- **Kept:**
  - The four locked `.claude/worktrees`.
  - Unmerged branches: `codex/ci-gates`, `feat/new-project`, `feat/settings`, `feat/dark-mode`, `feat/metacognitive` and `main`.
  - Branches checked out in worktrees: `langsmith`, `worktree-langsmith` and `feat/yaml-llm`.

### GC-0016 — 2026-12-08 — Claude Code — preserve and remove Codex worktrees `1a9c` and `llm-00`

- **Type:** recovery then cleanup, authorised by the owner ("Get the work worth getting and then remove them")
- **Finding:**
  - `1a9c` (`feat/yaml-llm`, base `f47472d`) held uncommitted, never-merged work: a YAML provider registry for Ollama, Anthropic, OpenAI and xAI, per-provider model discovery, a Model Settings picker, and a hardened private-file credential reader.
  - `llm-00` (detached `92155c3`) held an uncommitted early draft of LLM-07, already superseded by `9d4df54` in `develop`.
- **Preserved:**
  - `1a9c` became local branch `feat/yaml-llm-catalog` at `f97f398`. All 21 files were verified byte for byte, with a clean typecheck and 118/118 unit tests at that base. It needs porting onto current `develop` (catalogue runtime, Bifrost, `.env`), not a merge.
  - `llm-00` became local branch `archive/llm-07-draft` at `88bd02c`. All 23 changes were verified byte for byte. It is kept for reference only.
- **Removed:** both worktrees, with `git worktree remove --force` after preservation. Also removed the `feat/yaml-llm` pointer (`f47472d`, already in `develop`).
- **Open:** pushing `feat/yaml-llm-catalog` to GitHub was denied by the session's permission check, so both preservation branches exist only in this local repository until someone pushes them.

### GC-0017 — 2026-12-08 — Claude Code — merge inactive branches into `develop` and remove their worktrees

- **Type:** integration then cleanup, authorised by the owner ("merge and remove all branches and worktrees that are not active. Merge onto develop")
- **Active vs inactive:** the four locked `.claude/worktrees` (live Claude pids) and the `rf10-docs` scratch worktree of another session are active and were not touched. The Codex worktrees `73d3` (`codex/ci-gates`), `7b2c` (`feat/new-project`, 19 uncommitted files) and `863c` (`feat/settings`) had been idle since 2026-12-07 and were treated as inactive.
- **Merged into `develop`** on `merge/inactive-branches`, fast-forwarded and pushed (`1e13763..e1896f8`):
  - `codex/ci-gates` (tiered GitHub Actions CI), `dcc6e42`.
  - `feat/new-project` plus its uncommitted `7b2c` work, captured as `feat/new-project-complete` (`f3156b5`); merged at `87b10a8`.
  - `feat/dark-mode`: only the Home lifecycle expansion; its theme was superseded by `develop`'s (`aa59b1e`).
  - `feat/settings`: Settings, integrations, Quick Start and local enhancement previews, ported onto `develop`'s Studio workspace and model runtime (`e1896f8`).
- **Verification (Node 24.7):** typecheck clean; 456/456 unit; `api/` 92/92; Chrome Playwright 69 passed and 1 opt-in skip; build, contract export and `contract:check` (33 paths) passed.
- **Removed:** worktrees `73d3` and `863c` (clean) without `--force`; `7b2c` with `--force` after its 19 files were compared byte for byte with `f3156b5`. Local branches deleted with `git branch -d`: `codex/ci-gates`, `feat/new-project`, `feat/new-project-complete`, `feat/dark-mode`, `feat/settings`, `merge/inactive-branches`, `feat/bifrost-data-flow`, `feat/metacognitive`. Remote branches were left in place.
- **Kept, unmerged:**
  - `feat/yaml-llm-catalog` (pushed): live per-provider model discovery and Userly-held credentials conflict with the YAML catalogue as the only model list and with Bifrost holding credentials (ADR 0006/0009), so it needs an owner decision before porting.
  - `archive/llm-07-draft`: local only, superseded reference.
