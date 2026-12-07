---
name: "refactor-execute"
description: "Execute the complete significant refactor using dependency-ready slices."
disable-model-invocation: true
---

# refactor-execute

Read colocated `RULES.md` and `plans/REFACTOR-ARCHITECTURE.md`.

Read master, comparison, architecture and rules index. Establish baseline, reconcile task/eval deltas, dispatch independent work, checkpoint each slice, verify cutover and report. Never stop at a plan.

Return concise changed paths, test evidence, blockers and next task. Do not select a model provider or mutate the plugin.
