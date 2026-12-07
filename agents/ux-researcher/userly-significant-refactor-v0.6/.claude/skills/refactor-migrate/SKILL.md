---
name: "refactor-migrate"
description: "Reconcile persisted data and safely retire legacy implementation paths."
---

# refactor-migrate

Read colocated `RULES.md` and `plans/REFACTOR-ARCHITECTURE.md`.

Inventory data and consumers; use fixture migration/rollback and preserve lineage. One writer per entity. Verify parity and independent review before removing legacy. Never run production migrations.

Return concise changed paths, test evidence, blockers and next task. Do not select a model provider or mutate the plugin.
