---
name: "refactor-checkpoint"
description: "Verify task completion from actual commands and record evidence."
disable-model-invocation: true
---

# refactor-checkpoint

Read colocated `RULES.md` and `plans/REFACTOR-ARCHITECTURE.md`.

Run relevant original and reconciled evals, contract checks and affected regressions. Record base/diff identity, commands, exits and test counts in existing shared build log; classify missing/skipped as incomplete. Check scope and changed baseline tests. No self-certified approval.

Return concise changed paths, test evidence, blockers and next task. Do not select a model provider or mutate the plugin.
