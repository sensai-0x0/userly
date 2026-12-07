# Phase 00 — Preserve and baseline

| Field | Value |
| --- | --- |
| State | **ACCEPTED** by the owner on 2026-12-07, with two open exceptions (branch protection; other worktrees' dirty state). See [Owner resolution](#owner-resolution-2026-12-07). |
| Owner | Release engineer / repository owner (human). Prepared by Claude Code. |
| Branch | `chore/refactor-baseline` from `develop` |
| Base commit | `develop` = `origin/develop` = `539d8db` ("core added for both macos and chrome") |
| Recorded | 2026-12-07 |
| Brief | `MASTER_PROMPT_v0.3.md` §Phase 00 (untracked, primary checkout `agents/MASTER_PROMPT_v0.3.md`) |
| Related | [Git consolidation plan](../git-cleanup.md), ledger entry GC-0010 in [git-cleanup.interactions.md](../git-cleanup.interactions.md) |

No source code, contracts, refs other than this branch, worktrees, stashes or GitHub settings were changed. Nothing was reset, cleaned, restored, stashed or removed.

## 1. Refs and ancestry

| Ref | Commit | Relationship |
| --- | --- | --- |
| `main` = `origin/main` | `31e773a` | 5 commits behind `develop`, 0 ahead. Fast-forwardable. |
| `develop` = `origin/develop` = `feat/refactor` = `feature/ollama` | `539d8db` | In sync with the remote. |
| `worktree-refactor` | `31e773a` | Kept unchanged. This worktree now has `chore/refactor-baseline` checked out. |

`main..develop`: `2d638b5` (resolve conflict markers), `cffa640` (gateway behind catalogue runtime), `6fd3b4c` (Studio intelligence frontend), `9b15d2f` (merge of `codex/llm-userly-front`), `539d8db` (adds metacognitive framework zip, Butler PDF, git-cleanup plan, and three UI files).

### Local-only commits (not on any remote; not in `develop`)

| Branch | Commits | Worktree |
| --- | --- | --- |
| `feat/dark-mode` | `d009134`, `d324e29`, `67149a9` | `userly-dark` (marked *prunable*: directory missing) |
| `codex/ci-gates` | `3aee7a0` (tiered GitHub Actions CI) | `.codex/worktrees/73d3` |
| `feat/settings` | `3ed8f19` | `.codex/worktrees/863c` |
| `feat/new-project` | `43d274c` | `.codex/worktrees/7b2c` |
| `feat/2.0-backend` | `dbed20e` | `.claude/worktrees/design-update` (locked) |

These 7 commits exist only in this local object store. Phase 00 recommends that the owner tag them under `cleanup/` per [git-cleanup.md](../git-cleanup.md) Wave 0, without pushing until D7 is decided.

All detached worktree heads (`92155c3`, `94e30c6`, `f47472d`) and `4c0b091`/`6fd3b4c` are ancestors of `develop`.

### Worktrees

13 worktrees are registered: the primary checkout (`develop`), 8 Codex worktrees, 3 locked Claude worktrees and the prunable `userly-dark`. The isolation guard on this session prevents running `git status` inside other worktrees, so **their uncommitted state was not verified in this phase**. The last recorded check is in [git-cleanup.md](../git-cleanup.md) §4 and §10. Open decisions D4 (`providers` worktree) and D6 (`7b2c`, 15 dirty files) still apply. No worktree was modified.

`stash@{0}` (`9563913`, "On codex/llm-userly-front: llm-userly-front-wip…") is unchanged. Decision D5 still applies.

## 2. Primary checkout (`develop`) working state

The working tree was compared byte-for-byte against `git archive develop` (excluding `node_modules`, `dist`, `test-results`, `.git`, worktrees and `.DS_Store`).

### Tracked deletions (19)

| Path in `develop` | Disposition | Evidence |
| --- | --- | --- |
| `plans/backend/userly-llm-phases/*` (16 files) | **Moved**, byte-identical, to `plans/.archive/backend/userly-llm-phases/` | `diff -r` empty |
| `llm/backend/userly-llm-phases/fixtures/{events-v1,studio-context}.json` | **Moved**, byte-identical, to `llm/frontend/phased-llm/backend/userly-llm-phases/fixtures/` | `diff -r` empty except a `.DS_Store` |
| `docs/Butler  Your work, one step ahead.pdf` | **Deleted**, no copy in the checkout. Recoverable from `539d8db`. | Added in `539d8db`; no other path matches. **Needs human disposition.** |

The moves are uncommitted. If committed as they are, links in `README.md` (`llm/backend/userly-llm-phases/phase-04.md`) and `plans/STATE.md` (`backend/userly-llm-phases/README.md`) will break. Update the links in the same change.

### Modified tracked files (1)

- `.gitignore`: adds `*marketplace/*`.

### Untracked content (not in Git)

`agents/` (1.6 MB: master prompts, `langgraph-design/LANGGRAPH.md`, `metacogna/` including `SUPERVISOR.md` and ADR-004 *Reflective Self, option B*, `ux-researcher/` including `SUPERVISOR.md`), `refactorv0.2/` (Bifrost integration), `MASTER_PROMPT_v0.3`, `.claude/rules/`, `.metacogna/` (framework zip), `config/publlic/` (hexagonal architecture PNG; directory name is misspelled), `llm/frontend/phased-llm/`, `plans/.archive/`, `plans/design-refactor-071226/`, `plans/userly-significant-refactor-v0.6/`, `state/STATE-A.,md`, and empty `docs/archive/` and `plans/userly-merge/`. `.env` is present and was deliberately **not** copied.

The master prompt and the metacognition option B decision exist **only** as untracked files. They must be committed or otherwise preserved before any cleanup.

## 3. Recoverable snapshot

| Item | Value |
| --- | --- |
| Location | `../backups/phase00-20261207/develop-checkout-uncommitted.tgz` (sibling of the primary checkout, outside Git) |
| Contents | `.gitignore` plus every untracked path listed above, excluding `.env`, `__pycache__` and `.DS_Store`. 431 files. |
| Integrity | `SHA256SUMS` beside the archive. `shasum -a 256 -c` returned OK. |
| Restore test | Extracted to a scratch directory and compared with `diff -r` against `agents/`, `plans/`, `refactorv0.2/`, `MASTER_PROMPT_v0.3`, `llm/frontend/phased-llm/` and `.claude/rules/`: no differences. |
| Deleted files | All 19 are recoverable from `develop` (`git show 539d8db:<path>`). |
| Databases | None found. `~/.local/share/userly/workflow.sqlite` does not exist, `USERLY_DB` is not set in `.env`, and no `*.sqlite`/`*.db` exists in the project or Codex worktrees. |
| Secrets | `.env` stays outside Git and outside the snapshot. |

Restore: `tar -xzf develop-checkout-uncommitted.tgz -C <checkout>` after verifying the checksum. The archive is not encrypted. It contains planning material only, not credentials.

## 4. Command inventory and baseline results

Toolchain: Bun 1.3.14 and Python 3.11.6. Node **24.7.0** was used via nvm. The default `node` on `PATH` is 23.4.0, which is outside `engines` (`^22.18 || ^24 || >=26`).

| Command | Result on `539d8db` |
| --- | --- |
| `bun install --frozen-lockfile` (root, `api/`, `packages/research-engine/`) | Pass |
| `bun run typecheck` | Pass |
| `bun run build` | Pass |
| `bun run --silent contracts` | Pass (404,770-byte catalogue) |
| `bun run test` (Node 24.7) | **FAIL: 157/176 pass, 19 fail** — `tests/llm-orchestration.test.ts` (8), `tests/stage-http.test.ts` (6), `tests/llm-http.test.ts` (4), `tests/llm-config.test.ts` (1). Typical errors: HTTP 404 on `/<project>/runs/<id>/events`, and "The stage changed. Reload it and retry with the current revision." |
| `PLAYWRIGHT_PORT=4275 USERLY_API_PORT=4276 bun run test:browser` | **FAIL: 32 pass, 5 fail, 1 skipped (opt-in audit)** — every case in `tests/browser/llm-stream.spec.ts` except the first |
| `packages/research-engine`: `bun run verify` | Pass: 260 tests, typecheck |
| `api/`: `bun run typecheck`, `bun test`, `bun run contract:check` | Pass: 87 tests; 33 paths match `external_openapi.yaml` |
| `python3 .archive/active-plan/scripts/validate_spec.py` | Pass: 289 entries, 888 links |
| `validate_codex.py`, `run_evals.py --validate`, `test_eval_runner.py` | Pass: 10 skills, 55 eval contracts, runner tests OK |

### Regression localisation (unit suite, read-only exports of each commit)

| Commit | Result |
| --- | --- |
| `31e773a` (`main`) | 123/132 pass. 9 test files fail to load (consistent with the conflict markers that `2d638b5` later removed). |
| `6fd3b4c` (`codex/llm-userly-front` tip) | 110/110 pass |
| `539d8db` (`develop`) | 157/176 pass |

The 19 failures appeared when the backend LLM programme and `codex/llm-userly-front` were combined (`2d638b5` → `9b15d2f`). This is the add/add `src/workflow/llm-http-contracts.ts` conflict that git-cleanup decision **D2** says has no named canonical side. Wave 5 was committed without its gates, so it is recorded as *landed-unverified with regressions*. No test was disabled. Root cause and fix belong to Phase 01/02 (contract reconciliation), not Phase 00.

## 5. Repository protection

`gh api …/branches/{main,develop}/protection` returned *Branch not protected* for both. No rulesets exist. There is no CI on `develop` (`.github/` is absent; the CI proposal is the local-only `codex/ci-gates`). Proposed for owner approval, **not applied**:

- `main`: require PR, at least one approving review, resolved conversations and required status checks; block force pushes and deletion; restrict bypass to the human release owner.
- `develop`: require PR and status checks once `codex/ci-gates` lands; block force pushes.
- Required checks at first: typecheck, build, root unit, `api/` tests and contract check, and engine verify. Add browser checks after the `llm-stream` regressions are fixed, so required checks are meaningful rather than permanently red.

## 6. Architecture anchors recovered

| Item | Location | Status |
| --- | --- | --- |
| G01–G05 runtime gates | `src/workflow/machine.ts:27` (`gateIds`), phase table in [STATE.md](../STATE.md) | Tracked; unchanged |
| Metacognition option B (Reflective Self) | `agents/metacogna/architecture/ADR-004-reflective-self.md`, `agents/metacogna/handoff/DECISIONS.md` | **Untracked only**; in snapshot |
| `LANGGRAPH.md` | `agents/langgraph-design/LANGGRAPH.md` | **Untracked only**; in snapshot |
| Scoped `SUPERVISOR.md` | `.archive/active-plan/`, 5 under `.archive/extracted/` (tracked); `agents/metacogna/`, `agents/ux-researcher/` (untracked) | No root `SUPERVISOR.md` exists |
| Approved ADRs | `docs/adr/0001`–`0006` | Tracked; govern until superseded |

## Gate assessment

| Phase 00 gate criterion | Status |
| --- | --- |
| Recovery tested | **Met** for the primary checkout (checksum + restore diff). Not met for other worktrees' uncommitted state (not inspectable from this session). |
| Deleted files accounted for | **Met** — 18 moves verified byte-identical; 1 true deletion (Butler PDF) awaits human disposition. |
| Active worktrees safe | **Met** for actions in this phase (none touched). Their dirty state is unverified. |
| Baseline commit, test results and data inventory recorded | **Met** (this file). |
| No destructive changes | **Met** |
| Protected `main` and `develop` configured | **Not met** — requires human approval. |

## Unresolved conflicts and blockers

1. **D2 / test regressions:** the canonical `llm-http-contracts.ts` is undecided, and 19 unit and 5 browser failures followed from that merge.
2. **Instruction ownership:** `agents/AGENTS.md` is empty. `agents/ux-researcher/CLAUDE.md`, two scoped `SUPERVISOR.md` files, the master prompt and `LANGGRAPH.md` are untracked and outside the authority chain in root `AGENTS.md`. Phase 01 must reconcile them.
3. **Phase numbering collision:** the master prompt's phases 00–10 coexist with BE-00–BE-12, FE-00–FE-12, LLM-00–13, the Design 2.0 backend phases (D3) and the git-cleanup waves. Phase 01 must namespace them (proposal: `RF-00`…`RF-10`).
4. **Branching rule conflict:** the master prompt requires branching from `develop`, while `agents/SUGGEST-SEQUENCE.md` says "merge to develop and push to origin" at each block. The master prompt and root `AGENTS.md` (no commit/push without authorisation) both prevail, so no push was made.
5. **Node runtime drift:** the default `node` 23.4 is outside `engines`. Earlier STATE rows mix 23.4 and 24.7 results.

## Human decisions required

- Disposition of `docs/Butler  Your work, one step ahead.pdf` (restore or delete intentionally).
- Commit the 18 moves together with their link fixes, or revert them.
- Commit or archive the untracked `agents/`, `refactorv0.2/` and master prompt material (recommended: commit as reference material in its own PR to `develop`).
- Tag the 7 local-only commits (Wave 0) and decide D7 (push).
- Approve the branch-protection settings above.
- Run `git status --short` in each worktree, or authorise a session that can, to close the recovery criterion.

## Owner resolution (2026-12-07)

| Decision | Owner instruction | Applied on `chore/refactor-baseline` |
| --- | --- | --- |
| Butler PDF | Keep it, and make clear it is another SenSai/Metacogna product | Moved unchanged to `docs/related-products/butler/butler-your-work-one-step-ahead.pdf`, with a README that labels it as a separate product and the reference material for `packages/research-engine/fixtures/butler/`. |
| 18 moves | Commit | Applied with `git mv`. All references were repointed: 4 code paths (`tests/llm-events.test.ts`, `tests/llm-contracts.test.ts`, `tests/browser/support/llm-fixture-api.ts`, `scripts/llm-fixture-journey.ts`) and the doc links in `README.md`, `plans/STATE.md`, `docs/CONTRACTS.md`, `docs/adr/0006`, and `docs/operations/backend-handover.md`. Four of those doc links (`llm/backend/userly-llm-phases/*.md`) had already been broken on `develop`. The checkout's `llm/frontend/phased-llm/frontend/` is a byte-identical copy of the tracked `llm/frontend/userly-llm-frontend/`, so it was not duplicated. |
| Untracked `agents/`, `refactorv0.2/`, master prompt | Commit | `agents/` (including `MASTER_PROMPT_v0.3.md`, `langgraph-design/`, `metacogna/` with option B, and `ux-researcher/`) and `refactorv0.2/` were committed byte-identically, without `.DS_Store`/`__pycache__`. They were scanned for keys, tokens, emails and local paths first, and none were found. **The repository is public**, so this material is now public. The root `MASTER_PROMPT_v0.3` (an older near-duplicate) and `plans/userly-significant-refactor-v0.6/` (a byte-identical duplicate of `agents/ux-researcher/userly-significant-refactor-v0.6/`) were not committed again. Both remain in the snapshot. |
| Local-only commits | Coordinator chooses | Because the repository is public, the work-in-progress heads were **not pushed**. Annotated local tags `cleanup/{feat-dark-mode,codex-ci-gates,feat-settings,feat-new-project,feat-2.0-backend,stash-llm-userly-front-wip}-20261207` now protect them against branch deletion, and `../backups/phase00-20261207/local-only-refs.bundle` holds an off-Git copy (`git bundle verify` OK; its prerequisites are `develop` ancestors already on origin). Restore with `git fetch <bundle> 'refs/tags/cleanup/*:refs/tags/cleanup/*'`. |
| `.gitignore` | Commit | Added `*marketplace/*`. |
| Branch protection | Not yet decided | Still open. |

Still untracked in the primary checkout and preserved only in the snapshot: `.claude/rules/`, `.metacogna/` (the same zip is already tracked under `agents:rreflect and regroup/`), `config/publlic/` (architecture PNG), `plans/design-refactor-071226/`, `state/STATE-A.,md`, and the empty `docs/archive/` and `plans/userly-merge/`.

**Primary checkout note:** after this lands, the files committed here also exist as untracked files in the primary `develop` checkout. A `git pull` there will refuse to overwrite them instead of losing data. The checkout owner should verify they are identical (they were at 21:06) and remove the untracked copies before pulling.

## Rollback

This phase adds documentation only. Rollback is `git switch develop && git branch -D chore/refactor-baseline` from this worktree, which needs owner approval. The snapshot is independent of Git.

## Next eligible phase

**Phase 01 — Reconcile architecture and instruction ownership** becomes READY when the owner accepts this record and decides on the untracked `agents/` material. It may then start read-only, and its first deliverable should resolve D2 and the numbering collision. Phase 02 stays BLOCKED until Phase 01 is accepted.

## Re-verification (2026-12-08)

Branch `fix/rf00-reverification` from `origin/develop` `5d7477f`. Nothing was reset, cleaned, restored, stashed or removed. No other worktree was modified.

### Preservation

| Item | Result |
| --- | --- |
| 2026-12-07 snapshot | `shasum -a 256 -c` in `../backups/phase00-20261207/`: both artefacts OK |
| New local-only commits | `feat/2.0-backend` was pushed and merged (`5d7477f`), so it no longer needs local protection. 7 remained local-only: `feat/2.0-agent-interview` (`df2e7f5`…`0918772`) and `feat/metacognitive` (`5fc0b06`). They are tagged `cleanup/feat-2.0-agent-interview-20261208` and `cleanup/feat-metacognitive-20261208` (annotated, not pushed), and bundled to `../backups/phase00-20261208/local-only-refs.bundle` (`git bundle verify` OK, `SHA256SUMS` OK; prerequisite `4c0b091` is on `origin`). |
| Tracked deletions | None new on `develop` |
| Worktrees and stash | The 13 worktrees and `stash@{0}` are unchanged. Other worktrees' dirty state is still not inspectable from an isolated session. |

### Commits that bypassed PR review

`5738b0a`, `5af3928`, `c034d7d`, `bab3399`, `b373b87` and `5d7477f` were pushed to `develop` directly. A scan of `8da46c2..bab3399` for keys, tokens, private keys, emails and local paths found none. The only credential is the documented local-development default `userly_dev_local` bound to `127.0.0.1`. The repository is public. This is the strongest evidence for the open branch-protection exception.

### Defect found and fixed

`packages/db/tests/postgres-integration.test.ts` gated its live suite with `node:test`'s `{ skip }` option, which `bun test` (the package's runner) ignores. Every default run therefore tried to migrate and write to whatever PostgreSQL was listening on `127.0.0.1:5432`. On this machine it was rejected (`role "userly" does not exist`), so nothing was written. Fixed by choosing `describe.skip` unless `RUN_PG_TESTS=1`. `packages/db/tests/live-gating.test.ts` failed before the fix and passes after it. See RD-11.

### Ownership conflict resolved

The `/impact` Product Impact model (from `feat/2.0-backend`) and RF-08 `server/knowledge/` were checked for duplicate ownership. They share one causality authority and have distinct read and write roles. The result is recorded as RD-10 and enforced in `tests/boundaries.test.ts`.

### Gate re-assessment

| Criterion | Status |
| --- | --- |
| Recovery tested | Met for both snapshots and all local-only commits. Other worktrees' uncommitted state is still unverified. |
| Deleted files accounted for | Met |
| Active worktrees safe | Met (none touched) |
| Baseline, tests and data inventory recorded | Met: this section and the build log of 2026-12-08 |
| No destructive changes | Met |
| Protected `main` and `develop` | **Not met.** Needs the owner (RD-01). |

### Protection update (2026-12-08)

At the owner's instruction, branch protection is **on for `main`**: a PR with 1 approving review, stale approvals dismissed, resolved conversations required, force pushes and deletion blocked. `GET /branches/main` returns `protected: true`. There are no required status checks because no CI exists on `main`. Admins are not enforced, so the owner can merge releases without a second reviewer.

- The agent's `gh` login also has admin rights, so this setting alone does not stop an agent from merging to `main`. RD-01 (no agent pushes or merges to `main`) remains the control. To enforce it technically, give agents a non-admin token, or set `enforce_admins` once a second reviewer exists.
- `develop` is **not protected** yet.

Gate criterion "Protected `main` and `develop`": **partly met** (`main` only). The RF-00 exceptions are now `develop` protection and the unverified state of other worktrees.
