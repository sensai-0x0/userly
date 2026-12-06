# ADR 0001: Split the global research plugin from the Product Researcher application

- Status: accepted (2026-12-06)
- Related: [AGENTS.md](../../AGENTS.md), [open decision D08](../../.archive/active-plan/spec/open-decisions.md)

## Context

There were two copies of `sensai-0x0/sensai-ux`:

- `~/.claude/plugins/sensai-ux` tracked `origin/develop` at `4183b9c`.
- `plugin/sensai-ux` in this repository was four commits behind. It was committed as a submodule pointer without a `.gitmodules` entry, so a clone got an empty directory. The React app imported engine source through `../../plugin/sensai-ux/…`.

Each environment could build against a different engine without anyone noticing.

## Decision

The engine is general. The application has one specific role.

| Belongs to the **global plugin** (`sensai-0x0/sensai-ux`, installed for Claude at user scope) | Belongs to the **application** (this repository) |
| --- | --- |
| Research methodology and evidence rules | Phase state machine: states, transitions, roles and phase dependencies (`src/workflow/`) |
| Context, brief, evidence and review schemas | Gate runtime `evaluateGate` (PASS, HOLD, BLOCK) and the workflow runner (`server/`) |
| Intake, method selection, sampling and validators | Repository snapshot pinning, evidence graph and research drafts (`src/research/`) |
| `research-author` and `independent-reviewer` agents, skills, and the `/start` command | Consent ledger, append-only journal, idempotent commands and project isolation (`server/`) |
| Append-only history hooks, scoped to research history paths | Repo-local build skills `$ux-plan`, `$ux-build-poc` and `$ux-validate` (`.archive/active-plan/.agents/`) |

- The application gets the engine as a library dependency pinned to a commit: `"sensai-uiux": "github:sensai-0x0/sensai-ux#<sha>"`. To upgrade, change the SHA and run the checks.
- The global plugin moves on its own schedule. A plugin update never changes app behaviour without that pin change.
- `npm run build:plugin` builds the Codex bundle from the pinned package. Set `SENSAI_UX_SOURCE=<path>` to build from a local checkout. Codex packaging is plugin distribution, so it should eventually move into the plugin repository.

## Consequences

- `plugin/sensai-ux` is no longer tracked. A local checkout there is ignored.
- The application keeps its own phase and gate model. The engine's validators check the content of artifacts. The application's workflow decides when an artifact may be written, reviewed or used.
