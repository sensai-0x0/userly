# Userly v1.1 backend programme

This directory holds the backend part of the Product Impact upgrade (`plans/design-v2.0-update.md`, [prompt](../PROMPT.md)). It extends Userly v1.0 incrementally. The [baseline](BASELINE.md) records what exists and how each task is classified.

| Phase | Scope | Tasks | Status |
| --- | --- | --- | --- |
| [0](phase-0-baseline.md) | Baseline audit and classification | BE-H01 | Done |
| [1](phase-1-contracts.md) | Trace contracts, state semantics, derivation, fixtures | BE-H02–H04, H10 | Planned |
| [2](phase-2-persistence.md) | Versioned workflow migrations, project isolation | BE-H05, H06 | Planned |
| [3](phase-3-trace-service.md) | Trace service, artifact integration, HTTP routes | BE-H07–H09, H11 | Planned |
| [4](phase-4-intelligence.md) | Context assembly, generation, structured output, run events | BE-M03–M06 | Planned |
| [5](phase-5-propagation.md) | Typed relationships, evidence assessment, change detection and propagation, governance, delivery | BE-M01, M02, M07–M10 | Planned |
| [6](phase-6-outcomes.md) | Outcome records, intelligence evaluation | BE-M11, M12 | Planned |
| [7](phase-7-advanced.md) | Advanced capabilities (plan only) | BE-L01–L10 | Deferred |

## Working rules

- Each phase is committed separately on `feat/2.0-backend` after its checks pass.
- Run the checks on Node 24: `export PATH="$HOME/.nvm/versions/node/v24.7.0/bin:$PATH"`.
- Each phase runs `bun run test`, `bun run typecheck`, and `bun run --silent contracts`. Phases that touch shared server code also run `cd api && bun test`.
- The research contract `workflow-3` is not bumped. New contracts are versioned as `impact-1`.
- Each phase adds a row to the verification table in [STATE](../../STATE.md) and a build-log entry.
