---
name: "refactor-ai-profile"
description: "Implement stage-specific AI behaviour, context and structured section patches."
---

# refactor-ai-profile

Read colocated `RULES.md` and `plans/REFACTOR-ARCHITECTURE.md`.

Use behaviour reference and current model port; implement deterministic fallback, scoped prompt composition, structured output validation, usage limits, redacted trace. Test no calls for non-model actions.

Return concise changed paths, test evidence, blockers and next task. Do not select a model provider or mutate the plugin.
