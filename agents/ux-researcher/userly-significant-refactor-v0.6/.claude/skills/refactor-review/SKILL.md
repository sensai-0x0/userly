---
name: "refactor-review"
description: "Independently inspect refactor correctness, migration, UX and evaluation evidence."
disable-model-invocation: true
---

# refactor-review

Read colocated `RULES.md` and `plans/REFACTOR-ARCHITECTURE.md`.

Review actual diff, contracts, test results and migration safety. Identify severity, reproduction and acceptance gaps. Do not author or approve your own work. Return findings and recommendation to orchestrator; human approvals stay separate.

Return concise changed paths, test evidence, blockers and next task. Do not select a model provider or mutate the plugin.
