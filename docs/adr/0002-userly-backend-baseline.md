# ADR 0002 — Userly backend baseline

Adopted in Userly on 2026-12-06. [ADR 0001](0001-engine-plugin-and-application-split.md) records the upstream application's separate plugin release and dependency model.

| Input | Snapshot | Imported into Userly |
| --- | --- | --- |
| `uiux-sensAI-researcher` | `90ad09d267a9945a5bd1ac8e7531fba4b4fc8639` plus working-tree workflow additions on `feat/workflow-state-model` | Workbench, `server/`, `src/workflow/`, specification and evaluation archives, and local fixtures |
| `sensai-ux` | `4183b9cd9d30e7886281d25d7eb5b214f12a0e79` on `develop` | Reusable TypeScript research engine, contracts, reference docs, fixtures, and matching tests in `packages/research-engine/` |

The app resolves `sensai-uiux` from the local package that ships with Userly. The engine validates research content and the application owns project state, authority, and transitions. The engine's file checkpoints serve its own artifact workflow. They are separate records from the application's durable state and command journal.

Active plugin packaging, hook and CLI entry points, agents and skills remain in the upstream sources for separate plugin work. The researcher archive preserves historical harness specifications as reference data. The copied source includes no runtime project database, browser storage, or participant dataset. Both source directories remain intact.

`server/runner.ts` already uses `server/gate.ts`. The earlier, unused `server/workflow.ts` gate is excluded from the Userly baseline to keep one backend policy path. The upstream working tree retains both versions.
