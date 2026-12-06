# Sensai research engine in Userly

This package contains the reusable Sensai research methodology, deterministic planning and content validation. The package retains the `sensai-uiux` import name for existing workbench callers. See [source provenance](../../docs/adr/0002-userly-backend-baseline.md) and [contract ownership](../../docs/CONTRACTS.md).

The [methodology](docs/RESEARCH-METHODOLOGY.md) describes the research contracts. The reference documents retain the upstream plugin’s history and terminology. The `fixtures/` tree is for evaluation, including the inherited negative cases. Run `bun install --frozen-lockfile` and `bun run verify` from this directory.

Userly calls the pure intake, method selection, sampling, evidence and brief validation modules. The inherited file runtime lives in `src/state/checkpoint.ts`, `src/review/guard.ts`, `src/feedback/capture.ts`, `src/governance/` and `src/validate/project.ts`. These modules and their file schemas are reference-only for Userly.

The code in `src/eval/` drives the engine-only golden and negative fixture regressions, which run with `bun run verify`. The root [Studio evals](../../evals/state-management/) and [archived research catalog](../../.archive/active-plan/evals/README.md) cover different application boundaries.
