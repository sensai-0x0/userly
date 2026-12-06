# UX Researcher | Claude Code specification

This archive is a pre-implementation specification derived from the attached Product Researcher pre-PRD; it contains native Claude Code instructions and one-line implementation requirements, not a working application.

## Start here

1. Read `CLAUDE.md` and `source-pre-PRD.md`.
2. Run `python scripts/validate_spec.py` (Python standard library only).
3. Inspect `spec/open-decisions.md`, `spec/phase-map.md` and `spec/build-order.md`.
4. Start Claude Code from this directory and invoke `/ux-plan`; use `/ux-build-poc` for the next approved implementation slice.

## Contents

- 112 implementation file specifications under `spec/files/`, mirroring proposed target paths; `.md` suffixes indicate requirements, not source code.
- 8 native subagent definitions, 10 explicit custom commands and 8 reusable skills, each with its own adjacent rule file; rule sidecars must be read explicitly.
- `spec/manifest.json` and `spec/dependency-graph.json`: machine-readable dependency and scope records; `spec/index.md` provides a compact file index.
- `spec/build-order.md`: dependency waves; `spec/phase-map.md`: phase gates and deliverable coverage.

No LLM provider, model, embeddings or model-based classifier is selected. The optional assistance contract is not a dependency of the POC. Claude Code is the development tool; the proposed research runtime is deterministic-first. The source recommends PostgreSQL, Cytoscape, Tree-sitter, dependency-cruiser, Playwright, axe-core and pandas; optional hosted capture and tracing are deferred or gated. No integrations have been installed, no runtime tests have been executed, and no external writes have occurred.

## v0.2: Hook gate plan

Read `spec/hook-gates.md`: five entry/exit phase policies, two native Claude Code hook events, one shared deterministic gate engine, approval boundaries and fixture tests. The new hook targets are specifications only; no active `.claude/settings.json` or hook script is shipped. Implement and validate before activation.

## v0.3: Codex support
Start at `AGENTS.md`; run `python scripts/validate_codex.py` (Python 3.11+), then start Codex from the project root and request `$ux-plan`. See `PROMPTS.md` and `spec/codex-integration.md`. Claude Code remains supported. The v0.2 counts above describe the original Claude layer. Codex adds three optional implementation specifications and ten native skills with colocated rules. Both harnesses share `harness/build-log.md`. Examples are inactive; no actual `.codex/config.toml` or `.codex/hooks.json` ships.

## Eval-driven workflow (v0.4)
Use `evals/README.md` for discovery and `evals/loop.md` for the bounded repair prompt. Run `python scripts/run_evals.py --validate` before implementation; run selected case tests and record actual outcomes. Load `.agents/rules/INDEX.md`. No runtime tests are implemented by the evaluation catalog alone.
