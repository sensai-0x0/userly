---
name: "refactor-plan"
description: "Reconcile source specifications and identify dependency-ready refactor work."
disable-model-invocation: true
---

# refactor-plan

Read colocated `RULES.md` and `plans/REFACTOR-ARCHITECTURE.md`.

Inspect actual repo, run baseline, inventory duplicate owners and paths; map manifest and contract dependencies. Record baseline SHA, failures, write scopes, acceptance and rollback. Plan only, no application edits.

Return concise changed paths, test evidence, blockers and next task. Do not select a model provider or mutate the plugin.
