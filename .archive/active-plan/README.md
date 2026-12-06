# Product Researcher plans

This is the active v0.4 dual-harness planning bundle. The application runs from the [workspace root](../../README.md).

| Start here | What it covers |
| --- | --- |
| [Product brief](source-pre-PRD.md) and [strategy deck](media/decks/Product_Researcher_Strategy_Deck.pdf) | Product intent and original deliverables |
| [Phase map](spec/phase-map.md) and [gate policy](spec/hook-gates.md) | Research progression, prerequisites and approval boundaries |
| [Manifest](spec/manifest.json), [dependency graph](spec/dependency-graph.json) and [build order](spec/build-order.md) | implementation contracts, dependencies and engineering order |
| [Open decisions](spec/open-decisions.md) | Unresolved scope, thresholds, privacy and deployment decisions |
| [Agent instructions](AGENTS.md), [Codex workflows](PROMPTS.md) and [Claude Code](CLAUDE.md) | Shared operating procedures |
| [Eval catalog](evals/README.md) and [build log](harness/build-log.md) | Validation scope and observed results |
| [Sensai engine and docs](../../packages/research-engine/README.md) | Implementation of intake, methods, sampling and evidence validation |

The specifications describe distinct requirements for the research runtime and for the local planning UI. The manifest's frontend targets still use the upstream `web/` prefix. The runnable frontend is rooted at `../../package.json` and `../../src/`.

The [archive inventory](../README.md) links to each original ZIP and its extracted snapshot. The [evidence-handoff validation report](../extracted/Product-Researcher-Validation-Pack/ux_researcher_spec/docs/evidence-handoff/Validation-Report.md) and [reviewer worksheet](../extracted/Product-Researcher-Validation-Pack/ux_researcher_spec/docs/evidence-handoff/Reviewer-Dry-Run.md) preserve the offline proof and proposed human dry run. [Sensai UIUX’s architecture draft](../extracted/sensai-uiux-spec/sensai-uiux-spec/README.md) preserves the separate orchestration and feedback proposals.
