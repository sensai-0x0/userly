# UX Researcher | Claude Code specification

This archive is a pre-implementation specification derived from the attached Product Researcher pre-PRD; it contains native Claude Code instructions and one-line implementation requirements, not a working application.

## Start here

1. Read `CLAUDE.md` and `source-pre-PRD.md`.
2. Run `python scripts/validate_spec.py` (Python standard library only).
3. Inspect `spec/open-decisions.md`, `spec/phase-map.md` and `spec/build-order.md`.
4. Start Claude Code from this directory and invoke `/ux-plan`; use `/ux-build-poc` for the next approved implementation slice.

## Contents

- 107 implementation file specifications under `spec/files/`, mirroring proposed target paths; `.md` suffixes indicate requirements, not source code.
- 8 native subagent definitions, 10 explicit custom commands and 8 reusable skills, each with its own adjacent rule file; rule sidecars must be read explicitly.
- `spec/manifest.json` and `spec/dependency-graph.json`: machine-readable dependency and scope records; `spec/index.md` provides a compact file index.
- `spec/build-order.md`: dependency waves; `spec/phase-map.md`: phase gates and deliverable coverage.

No LLM provider, model, embeddings or model-based classifier is selected. The optional assistance contract is not a dependency of the POC. Claude Code is the development tool; the proposed research runtime is deterministic-first. The source recommends PostgreSQL, Cytoscape, Tree-sitter, dependency-cruiser, Playwright, axe-core and pandas; optional hosted capture and tracing are deferred or gated. No integrations have been installed, no runtime tests have been executed, and no external writes have occurred.
