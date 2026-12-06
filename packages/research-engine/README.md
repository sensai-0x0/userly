# Sensai research engine in Userly

This package contains the reusable Sensai research methodology, deterministic planning and content validation. The package retains the `sensai-uiux` import name for existing workbench callers. See [source provenance](../../docs/adr/0002-userly-backend-baseline.md) and [contract ownership](../../docs/CONTRACTS.md).

The [methodology](docs/RESEARCH-METHODOLOGY.md) describes the research contracts. The reference documents retain the upstream plugin’s history and terminology. The `fixtures/` tree is for evaluation, including the inherited negative cases. Run `bun install --frozen-lockfile` and `bun run verify` from this directory.
