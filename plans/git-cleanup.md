# Git consolidation plan (WIP)

**Status:** WIP — analysis complete, nothing consolidated. No ref, index or worktree has been changed by this plan.
**Snapshot:** 2026-12-07T16:36+10:30 (ACDT), `develop` at `31e773a`.
**Integration target:** `develop`. **Release pointer:** `main` (fast-forward only).
**Authority:** [AGENTS.md](../AGENTS.md) requires owner authorisation before commit, push, deploy, branch deletion or worktree removal.
**Interaction log:** [git-cleanup.interactions.md](git-cleanup.interactions.md) — every observation, decision and run against this plan is appended there, not here.

> **The repository moved while this plan was written.** In one analysis window `develop` moved `d796ad7 → 31e773a`, `main` moved `6040674 → 87c9ffa`, `origin/main` moved `f47472d → 31e773a`, `feat/dark-mode` moved `94e30c6 → be80935`, and the primary worktree gained a staged model-gateway reconciliation. A concurrent session is committing and merging. Every SHA below is a snapshot, not a pin. Run §2 before acting; if anything differs, append a ledger entry and update §3 first.

> **Snapshot superseded — see ledger GC-0008.** After this snapshot the gateway work was committed as `cffa640` (`develop`), and a merge of `codex/llm-userly-front` began in the primary worktree with eight unresolved conflicts. §3, §4, §7 Wave 5 and D1 no longer describe the working state. Do not start any wave until that merge concludes or aborts and §2 has been re-run.

## 1. Objective and non-goals

**Objective.** One integration history on `develop`, with `main` a fast-forward release pointer, where every unmerged commit is either reachable from `develop` or preserved on a tagged archive ref with a written disposition, and every worktree is either actively owned or safely retired.

**Done when:**

1. Every unmerged ref in §3 has landed on `develop` or been archived under a `cleanup/` tag.
2. `main` is an ancestor of `develop` and can fast-forward.
3. Every remaining worktree has a named owner and no uncommitted work that is absent from a branch or tag.
4. Gates in §11 pass on the resulting `develop`.
5. The ledger is closed with a final entry and this file's status reads `DONE`.

**Non-goals:**

- Rewriting published history. Only `origin/main` and `origin/develop` exist remotely; no feature branch is published.
- Deleting research, participant or evidence data.
- Changing HTTP contracts, the phase machine or the execution-state model as part of a merge.
- Landing the LLM frontend before the model-gateway contract is frozen (decision D2).
- Committing, pushing or deploying. Those remain explicitly unauthorised until the owner says otherwise.

## 2. Re-baseline (run this first)

```sh
git fetch --all --prune
for r in develop main origin/main origin/develop; do
  printf '%-16s %s  %s\n' "$r" "$(git rev-parse --short "$r")" "$(git log -1 --format='%s' "$r")"
done
git for-each-ref --format='%(refname:short) %(objectname:short)' refs/heads refs/remotes
git worktree list --porcelain
for p in $(git worktree list --porcelain | awk '/^worktree /{print $2}'); do
  printf '\n### %s\n' "$p"; git -C "$p" status --short --branch
done
git stash list
git tag --list 'cleanup/*' 'backup/*'
```

**Stop and append a ledger entry if:**

- an unmerged branch SHA differs from §3 — another session landed or rewrote work;
- a worktree marked clean in §4 is now dirty — another session is writing there;
- `develop` is no longer an ancestor of `main`/`origin/main` in the expected direction;
- a `cleanup/*` tag already exists for a ref you are about to snapshot.

Do not "fix" a mismatch by resetting. Record it, then re-plan the affected wave.

## 3. Snapshot: refs

`ahead/behind` is against `develop` at snapshot time. `Merged` means `git merge-base --is-ancestor <ref> develop` succeeds.

### 3.1 Unmerged — real work to land

| Ref | SHA | Ahead / behind | Content | Merge-tree vs `develop` | Disposition |
| --- | --- | --- | --- | --- | --- |
| `feat/dark-mode` | `be80935` | +3 / −0 | Theme tokens, home lifecycle expansion, dark-mode design records, `tests/theme.test.ts` | Clean | Wave 1 |
| `feat/new-project` | `43d274c` | +1 / −10 | `src/workflow/project-catalog.ts`, contract test, docs | Clean | Wave 1 |
| `feat/2.0-backend` | `dbed20e` | +1 / −29 | Design 2.0 backend `BASELINE.md`, `README.md`, `phase-0…7-*.md` | 1 conflict: `build-log.md` | Wave 2 |
| `codex/ci-gates` | `3aee7a0` | +1 / −12 | `.github/workflows/ci.yml`, `ci-main.yml`, README, GAPS | 2 conflicts: `build-log.md`, `plans/GAPS.md` | Wave 3 |
| `feat/settings` | `3ed8f19` | +1 / −31 | Settings, integrations modal, Quick Start, enhancement contract, browser spec | 17 conflicts | Wave 4 — blocked by D1 |
| `codex/llm-userly-front` | `6fd3b4c` | +1 / −34 | LLM frontend programme, fixture API, two browser specs, `llm-http-contracts.ts` | 8 conflicts, one add/add | Wave 5 — blocked by D2 |

### 3.2 Already contained — retire, do not merge again

All of these are ancestors of `develop`; merging them is a no-op and deleting them loses no commits once tagged.

| Refs | SHA | Note |
| --- | --- | --- |
| `feat/yaml-llm`, `codex/userly-docs`, `worktree-design-update`, `worktree-providers` | `f47472d` | Four refs for one commit (former `origin/main`) |
| `feat/2.0-agent-interview`, `design-updates` | `4c0b091` | Two refs for one commit; Design 2.0 base |
| `feat/design-v2` | `b2af34f` | Contained in `develop` |
| `feat/floating-sidebar-collapsible-panels` | `c95abd7` | Containment merged at `d796ad7` |
| `feat/redesign` | `77f6f5e` | Contained |
| `feat/redesign-frontend` | `e893dbe` | Containment merged at `f4519a9` |
| `hotfix/llm-consolidated` | `94e30c6` | LLM-12 head; contained |

### 3.3 Branch heads and pointers

| Ref | SHA | Relation | Disposition |
| --- | --- | --- | --- |
| `develop` | `31e773a` | Integration head; equals `origin/main` | Integrate here |
| `main` | `87c9ffa` | Ancestor of `develop`; 3 README commits behind | Fast-forward in Wave 6 |
| `origin/main` | `31e773a` | Published release pointer | Source of truth; do not rewrite |
| `origin/develop` | `d796ad7` | 5 commits behind `develop` | Fast-forward in Wave 6 with authorisation |

**Remote hygiene:** remote `main` is currently **ahead of** remote `develop`. That inversion must be resolved in Wave 6, not by resetting either ref.

## 4. Snapshot: worktrees and uncommitted state

| Worktree | HEAD | Dirty | Owner / state | Disposition |
| --- | --- | --- | --- | --- |
| `…/userly/userly` (primary) | `develop` `31e773a` | 5 staged + 1 partial server file, `server/model-gateway.ts` untracked, 2 modified plan docs | Active A2/A3 gateway reconciliation (concurrent session) | **Do not touch.** Freeze before any merge (D1) |
| `.codex/worktrees/1a9c/userly` | `feat/yaml-llm` `f47472d` | 13 modified, 7 untracked | Branch already merged; dirt may be stale | Snapshot, triage, retire |
| `.codex/worktrees/1c11/userly` | detached `94e30c6` | Clean | None | Remove |
| `.codex/worktrees/73d3/userly` | `codex/ci-gates` `3aee7a0` | Clean | Wave 3 owner | Keep until Wave 3 |
| `.codex/worktrees/7b2c/userly` | `feat/new-project` `43d274c` | 15 modified, 4 untracked | Active work after the commit | Commit or archive before Wave 1 |
| `.codex/worktrees/863c/userly` | `feat/settings` `3ed8f19` | Clean | Wave 4 owner | Keep until Wave 4 |
| `.codex/worktrees/llm-00/userly` | detached `92155c3` | 20 modified, 1 deleted, 2 untracked | Detached, no branch | Snapshot, triage, retire |
| `.codex/worktrees/research-engine-merge/userly` | detached `f47472d` | Clean | None | Remove |
| `.codex/worktrees/userly-frontend-llm/userly` | `codex/llm-userly-front` `6fd3b4c` | Clean | Wave 5 owner | Keep until Wave 5 |
| `…/Metacogna/userly/userly-dark` | `feat/dark-mode` `be80935` | 2 untracked | Active | Keep |
| `…/.claude/worktrees/design-update` | `feat/2.0-backend` `dbed20e` | 2 untracked | Active, **locked** by a Claude session | Keep; unlock only when the session ends |
| `…/.claude/worktrees/providers` | `feat/2.0-agent-interview` `4c0b091` | 3 untracked | Branch merged, untracked interview work | Move untracked work to a new branch (D4) |

**Existing safety net:** tags `backup/pre-consolidation-1a9c` (`fdcf96b`), `-7b2c` (`612f89c`) and `-llm-00` (`2b29a32`) were taken at 11:17. They predate the current dirt and are **not** sufficient for removal. Refresh them in Wave 0.

**Stash:** `stash@{0}` — `On codex/llm-userly-front: llm-userly-front-wip-…` — 30 files, +388/−151, including `src/workflow/machine.ts`, `questions.ts` and workflow lifecycle tests. It is not on any branch. Triage before Wave 5 (D5).

## 5. Safety invariants

1. **Snapshot before touch.** Tag every unmerged head and every dirty worktree before any rebase, merge or removal.
2. **No force-push.** Every feature ref is local-only today. If a ref becomes published, switch that wave from rebase to merge-only.
3. **Shared ledgers resolve by union.** `build-log.md`, `plans/STATE.md`, `plans/GAPS.md`, `README.md` and `docs/CONTRACTS.md` are append-or-merge files. Never resolve them with `--ours`/`--theirs` or by deleting one side.
4. **One wave at a time.** A wave ends only when its gates pass and the ledger entry is complete. Do not start the next wave on a dirty or unverified `develop`.
5. **Dirty worktrees are read-only.** No `reset --hard`, `checkout -- .`, `clean -fd` or `worktree remove --force` on a dirty tree.
6. **Do not commit another session's staged changes.** The primary worktree currently has staged server changes owned by an active session.
7. **No push, deploy, branch deletion or worktree removal without owner authorisation.**
8. **Preserve provenance.** After a rebase, land with `merge --no-ff`. Do not squash another author's commit. Do not rewrite a merge commit that is already on `develop`.
9. **This file states intent; the ledger states history.** Corrections are new ledger entries, never edits to old ones.

## 6. Target history shape

```
origin/main ──● 31e773a (release, published)
develop ─────● 31e773a ─┬─ merge feat/dark-mode
                        ├─ merge feat/new-project
                        ├─ merge feat/2.0-backend
                        ├─ merge codex/ci-gates
                        ├─ merge feat/settings          (after D1)
                        └─ merge codex/llm-userly-front (after D2)
main ────────● fast-forward to develop in Wave 6
```

- `develop` is the only integration branch. Feature work reaches it through `merge --no-ff`.
- Local single-commit branches whose base is stale (`feat/settings`, `codex/llm-userly-front`, `codex/ci-gates`) are rebased onto `develop` in their own worktree, then merged. Rebase is safe **only while the ref is unpublished**; re-check in §2.
- `main` never receives direct feature merges. It fast-forwards from `develop` after gates.
- Tags, not branches, are the long-term archive for superseded work.

## 7. Landing waves

**Where merges run.** The primary worktree is owned by an active gateway session and is currently dirty (`develop` `31e773a` plus staged and untracked server changes). Do **not** merge, rebase or switch branches there. Run integration in a dedicated detached worktree from Wave 0 onwards:

```sh
git worktree add --detach /Users/nullzero/Metacogna/userly/userly-integrate develop
cd /Users/nullzero/Metacogna/userly/userly-integrate
```

Merge there, run gates there, then fast-forward `develop` in the primary worktree **only after** the owner confirms it is clean:

```sh
git -C /Users/nullzero/Metacogna/userly/userly merge --ff-only <integration-sha>
```

If the owner instead commits and parks the gateway work first (D1), the primary worktree may be used directly. Pick one route per wave and record it in the ledger.

| Wave | Branches | Order rationale | Entry condition | Exit gate |
| --- | --- | --- | --- | --- |
| 0 | — | Freeze the moving parts | Owner authorises snapshot tags | Every unmerged head and dirty tree tagged |
| 1 | `feat/dark-mode`, `feat/new-project` | Clean merges; no overlap with each other | Wave 0 tags exist | G1–G5, targeted tests |
| 2 | `feat/2.0-backend` | Docs only; settles the Design 2.0 backend numbering | Wave 1 merged; D3 decided | G1, G3, docs link check |
| 3 | `codex/ci-gates` | Independent infrastructure; touch only ledgers | Wave 2 merged; workflows validated | G1–G5 |
| 4 | `feat/settings` | Highest conflict surface; overlaps the gateway work | **D1 closed**; primary worktree committed and clean | G1–G6 |
| 5 | `codex/llm-userly-front` | Depends on the canonical gateway contract | **D2 closed**; D5 triaged | G1–G7 |
| 6 | `main`, `origin/develop` | Release and remote sync | Waves 1–5 green | `main` fast-forwards; remote refs match |

### Wave 0 — freeze

Run tags from the primary worktree (tags are refs and do not touch the index). Create the integration worktree here too; it is required by every later wave.

```sh
git worktree add --detach /Users/nullzero/Metacogna/userly/userly-integrate develop

stamp=$(date +%Y%m%dT%H%M%S)

# 1. Tag every unmerged head.
for r in feat/dark-mode feat/new-project feat/2.0-backend codex/ci-gates \
         feat/settings codex/llm-userly-front; do
  git tag -a "cleanup/head/$r/$stamp" -m "pre-consolidation head: $r" "$r"
done

# 2. Snapshot a dirty worktree WITHOUT touching its index or files.
snapshot_worktree() {
  p="$1"; name="$2"
  idx=$(mktemp); rm -f "$idx"
  GIT_INDEX_FILE="$idx" git -C "$p" read-tree HEAD
  GIT_INDEX_FILE="$idx" git -C "$p" add -A
  tree=$(GIT_INDEX_FILE="$idx" git -C "$p" write-tree)
  commit=$(git -C "$p" commit-tree "$tree" -p HEAD \
    -m "cleanup snapshot: $name $stamp")
  git tag -a "cleanup/wip/$name/$stamp" -m "dirty worktree: $p" "$commit"
  rm -f "$idx"
  printf '%s -> %s\n' "$p" "$commit"
}
```

Apply `snapshot_worktree` to: `1a9c` (`yaml-llm`), `7b2c` (`new-project`), `llm-00`, `userly-dark`, `design-update`, `providers`, and the primary worktree. Verify with `git show --stat cleanup/wip/<name>/<stamp>` that untracked files are present.

Do **not** use `git stash push` to snapshot: it mutates the worktree you are trying to preserve.

### Wave 1 — clean, additive branches

**`feat/dark-mode`** (`be80935`, 21 files): theme tokens, lifecycle expansion, design records, `tests/theme.test.ts`, `tests/lifecycle-map.test.ts`. Already based on `develop`; merge-tree clean.

```sh
git -C /Users/nullzero/Metacogna/userly/userly-dark switch feat/dark-mode
git -C /Users/nullzero/Metacogna/userly/userly-dark rebase develop   # expect no-op
cd /Users/nullzero/Metacogna/userly/userly-integrate
git merge --no-ff feat/dark-mode
```

**`feat/new-project`** (`43d274c`, 6 files): adds `src/workflow/project-catalog.ts`, its contract test, and docs. Purely additive; merge-tree clean. It is 10 behind; rebase in the `7b2c` worktree **after** committing or archiving its 15 modified files (D6).

```sh
git -C /Users/nullzero/.codex/worktrees/7b2c/userly rebase develop
cd /Users/nullzero/Metacogna/userly/userly-integrate
git merge --no-ff feat/new-project
```

### Wave 2 — `feat/2.0-backend`

Adds `plans/design-2.0/backend/BASELINE.md`, `README.md` and `phase-0…7-contracts.md`, plus `plans/design-2.0/PROMPT.md`. Docs only.

- Conflict: `.archive/active-plan/harness/build-log.md` — append both sides chronologically.
- Before merging, resolve **D3**: commit `87c9ffa` already added `plans/design-2.0/backend/be-phase-00…03.md` with a different numbering scheme. Decide whether `be-phase-NN` or `phase-N-contracts` is canonical; merge-tree is clean only because the filenames differ.
- Gate: `bun install --frozen-lockfile`, `bun run typecheck`; no runtime change.

### Wave 3 — `codex/ci-gates`

Adds `.github/workflows/ci.yml` and `ci-main.yml`, README/STATE/GAPS entries.

- Conflicts: `build-log.md`, `plans/GAPS.md`. Both are shared ledgers — union, then confirm the GAPS row still describes the same gap.
- Validate before merge: every command the workflows call exists in `package.json`; Playwright install step matches `@playwright/test`; no workflow references a path absent on `develop`; `bun install --frozen-lockfile` is used, not `npm`.
- Gates: G1–G5 locally. CI cannot be fully verified until the workflow runs on a push — record that as a residual risk, do not claim it passed.

### Wave 4 — `feat/settings` (blocked by D1)

Largest conflict surface: 51 files, 17 conflicts. It overlaps the active gateway reconciliation in `src/components/workspace/StageWorkspace.tsx`, `StudioConnect.tsx`, `src/research/runtime-client.ts`, `src/workflow/stage-http-contracts.ts`, `server/http.ts`, `server/stage-service.ts` and `server/start.ts`.

Conflicts: `build-log.md`, `README.md`, `docs/CONTRACTS.md`, `plans/STATE.md`, `server/http.ts`, `server/stage-service.ts`, `server/start.ts`, `src/App.tsx`, `src/components/AreaPages.tsx`, `src/components/workspace/StageWorkspace.tsx`, `src/components/workspace/StudioConnect.tsx`, `src/navigation.ts`, `src/research/runtime-client.ts`, `src/routes.ts`, `src/vite.config.mjs`, `src/workflow/stage-http-contracts.ts`, `tests/stage-http.test.ts`.

Method:

```sh
git -C /Users/nullzero/.codex/worktrees/863c/userly switch feat/settings
git -C /Users/nullzero/.codex/worktrees/863c/userly rebase develop
# resolve per file, with the owner of the gateway work present
```

- Resolve ledgers by union (invariant 3).
- Resolve `App.tsx`, `navigation.ts`, `routes.ts` together — they are one navigation contract.
- Resolve the stage HTTP contract against the **frozen** gateway shape from D1, not the older base.
- Never `-X ours` / `-X theirs` on a code conflict.
- Abort (`git rebase --abort`) if navigation or stage-contract intent is unclear.

Merge in the integration worktree, then gate:

```sh
cd /Users/nullzero/Metacogna/userly/userly-integrate
git merge --no-ff feat/settings
```

Gates: G1–G6, including `tests/browser/settings-and-quick-start.spec.ts`.

### Wave 5 — `codex/llm-userly-front` (blocked by D2)

Adds the LLM frontend programme docs, `llm-client.ts`, `llm-events.ts`, `llm-http-contracts.ts`, `IntelligenceSettings`, `RunIntelligence`, a fixture API and two browser specs.

Conflicts: `build-log.md`, `scripts/export-contracts.ts`, `src/components/RuntimeWorkspace.tsx`, `src/components/workspace/StageWorkspace.tsx`, `src/components/workspace/StudioConnect.tsx`, `src/research/runtime-client.ts`, `src/research/stage-client.ts`, and **add/add** on `src/workflow/llm-http-contracts.ts`.

Method:

1. Freeze the canonical `llm-http-contracts.ts` (D2). Do not let a rebase pick a side.
2. Rebase the branch; rewrite the contract module to the canonical shape rather than replaying the old one.
3. Reconcile `RuntimeWorkspace`/`StageWorkspace`/`StudioConnect` against the post-Wave-4 UI.
4. Run the fixture API specs; they do not need live credentials.

Gates: G1–G5, `node --test tests/llm-events.test.ts`, `bunx playwright test tests/browser/llm-artifacts.spec.ts tests/browser/llm-stream.spec.ts`. No live provider call.

### Wave 6 — release and remote sync (authorisation required)

`main` is not checked out in any worktree, so it can be advanced from the integration worktree.

```sh
cd /Users/nullzero/Metacogna/userly/userly-integrate
git switch main
git merge --ff-only develop
git push origin main                 # only with explicit authorisation
git push origin develop:develop      # fast-forward, only with authorisation
```

After the push, `origin/main` and `origin/develop` should match. If the owner wants `develop` to lead `main`, push `develop` only and leave `main` for release.

## 8. Commit-level notes

| Commit | Adds | Risk |
| --- | --- | --- |
| `be80935` + `5ffe79d` + `79eecf7` | Dark-mode tokens, lifecycle phase expansion, doc updates, theme test | Low. Clean merge; verify token values against Design 2.0 rather than overwriting |
| `43d274c` | Project catalogue contract + test | Low. Additive; confirm no duplicate catalogue logic already on `develop` |
| `dbed20e` | Design 2.0 backend phase docs | Low, but two competing numbering schemes (D3) |
| `3aee7a0` | CI workflows and gate documentation | Medium. Must match real scripts; cannot be proven until CI runs |
| `3ed8f19` | Settings, integrations, Quick Start, enhancement contract | High. 17 conflicts; overlaps active gateway work |
| `6fd3b4c` | LLM frontend programme + fixture API | High. Depends on a contract that does not yet have one owner |
| `286cf13` (already on `develop`) | A2/A3 gateway slice + LLM phase docs moved to `plans/backend/` | Already integrated; the primary worktree holds further uncommitted edits |
| `87c9ffa` (already on `develop`) | Collapse of `develop` + A2/A3 onto `main` | Already integrated; also added `plans/design-2.0/backend/be-phase-*` |
| `31e773a`, `85d53a6`, `51489ef` | README-only commits | Trivial; `main` is 3 behind |

## 9. Archive and delete list (after Wave 6)

Delete only after the `cleanup/head/*` tags exist and are pushed (if the owner wants remote archive tags).

```sh
# contained refs
git branch -d feat/yaml-llm codex/userly-docs worktree-design-update worktree-providers \
               feat/2.0-agent-interview design-updates feat/design-v2 \
               feat/floating-sidebar-collapsible-panels feat/redesign \
               feat/redesign-frontend hotfix/llm-consolidated

# duplicate refs for the same commit
git branch -d design-updates worktree-design-update worktree-providers
```

Do not delete `main`, `develop`, or any unmerged branch before its wave is green. Do not delete `hotfix/llm-consolidated` until the LLM programme is released, unless the owner prefers the tag alone.

## 10. Dirty-worktree triage

For each dirty tree, answer three questions before removal: **is the work already on a branch? is it in a `cleanup/wip/*` tag? who owns it?**

| Worktree | Required action |
| --- | --- |
| primary | Freeze. Commit the A2/A3 gateway reconciliation to a new branch from `develop` (owner decision D1). Do not let a wave merge while it is dirty |
| `1a9c` | Compare dirt with `backup/pre-consolidation-1a9c` and `develop`; most is likely stale. Archive, then remove |
| `7b2c` | 15 modified files are work after `43d274c`. Commit them to `feat/new-project` before rebasing, or archive and drop |
| `llm-00` | Detached with 20 modified files. Archive under `cleanup/wip/llm-00`, then remove |
| `userly-dark` | Active; keep |
| `design-update` | Locked by a Claude session; keep. Untracked `server/impact-fixtures.ts`, `src/workflow/impact.ts` must move to a branch if kept |
| `providers` | Branch already merged, but three untracked interview files are real work. Move to `feat/agent-interview` (D4) |
| `1c11`, `research-engine-merge` | Clean detached trees; remove |

Removal recipe (only when clean or snapshotted):

```sh
git worktree remove --force <path>   # requires owner authorisation
git worktree prune
```

`--force` is listed only for already-snapshotted trees. It is not permitted on a tree with unsnapshotted dirt.

## 11. Verification gates

Run from the primary worktree unless stated. Record the observed output in the ledger and append to the [build log](../.archive/active-plan/harness/build-log.md) where the wave changes runtime behaviour.

| Gate | Command | Applies to | Pass condition |
| --- | --- | --- | --- |
| G1 | `bun install --frozen-lockfile` | every wave | Exit 0; `bun.lock` unchanged |
| G2 | `bun run test` | Waves 1, 3, 4, 5 | All tests pass |
| G3 | `bun run typecheck` | every wave | Exit 0 |
| G4 | `bun run build` | Waves 1, 3, 4, 5 | Build succeeds |
| G5 | `bun run contracts` | Waves 1, 2, 4, 5 | Contract export succeeds; diff reviewed |
| G6 | `PLAYWRIGHT_CHANNEL=chrome bunx playwright test <spec>` | Wave 4 | Added spec passes |
| G7 | `bunx playwright test tests/browser/llm-*.spec.ts` | Wave 5 | Both specs pass against the fixture API |
| G8 | `cd packages/research-engine && bun install --frozen-lockfile && bun run verify` | only if `packages/research-engine/` changed | Not expected for these waves |
| G9 | `cd api && bun test` | only if `api/` changed | Not expected for these waves |

Browser tests start their own API on 4176; if ports are busy, use `PLAYWRIGHT_PORT=4275 USERLY_API_PORT=4276` per [README.md](../README.md).

**Do not claim a gate passed if it was not run.** If CI cannot run locally, record it as unverified.

## 12. Rollback

| Situation | Recovery |
| --- | --- |
| Bad merge on `develop`, not pushed | `git merge --abort` before commit; after commit `git reset --keep cleanup/wave-N-start` |
| Bad rebase in a feature worktree | `git rebase --abort`; if already completed, `git reset --keep cleanup/head/<ref>/<stamp>` |
| Worktree removed by mistake | `git worktree add <path> cleanup/wip/<name>/<stamp>` or the head tag |
| Branch deleted by mistake | `git branch <name> cleanup/head/<name>/<stamp>` |
| Merge pushed to `origin/main` | Stop. Do not force-push. Add a revert commit and record it in the ledger |
| Lost commit | `git reflog`, then tag it immediately |

Never expire the reflog or run `git gc --prune=now` during this cleanup.

## 13. Open decisions (blocking)

| ID | Decision | Blocks | Owner |
| --- | --- | --- | --- |
| D1 | Who owns the in-progress A2/A3 gateway reconciliation in the primary worktree, and when is it committed and green? | All merges; Waves 1–5 unless the dedicated integration worktree is used | Model-gateway owner |
| D2 | Which `llm-http-contracts.ts` is canonical — `develop`'s gateway contract or `codex/llm-userly-front`'s? | Wave 5 | Backend + frontend owners |
| D3 | Is `be-phase-NN.md` or `phase-N-contracts.md` the canonical Design 2.0 backend numbering? | Wave 2 | Design/backend owner |
| D4 | Keep the interview-domain untracked work in the `providers` worktree? If yes, on which branch? | Worktree retirement | Research owner |
| D5 | Does `stash@{0}` (30 files, workflow contracts/lifecycle) contain work that must land? | Wave 5 and branch deletion | Workflow owner |
| D6 | Are the 15 dirty files in `7b2c` part of `feat/new-project` or a separate change? | Wave 1 | New-project owner |
| D7 | Authorise push of `develop`, `main` and archive tags? | Wave 6 | Repository owner |

## 14. Interaction tracking

This plan is intentionally stable: it describes intent and does not accumulate run logs. Every interaction with it — an observation, a decision, a wave start, a gate result, an abort, a correction — is appended to [git-cleanup.interactions.md](git-cleanup.interactions.md).

Rules:

- One entry per interaction, append-only.
- Record SHAs before and after; never "same as before".
- Reference the wave and section.
- Record commands run, result and evidence location.
- Correct a mistake with a new entry that references the superseded one.
- No secrets, credentials or participant data.

A wave may not be marked complete in the ledger without its gate evidence.
