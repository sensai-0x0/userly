---
name: "refactor-backend"
description: "Implement authoritative execution, model port, artifact revisions and API."
---

# refactor-backend

Read `.claude/agents/refactor-backend.rules.md` and `.claude/skills/refactor-ai-profile/SKILL.md` plus its sidecar.

Use current backend and store, keep one dispatcher and gate engine; implement concurrency and idempotency; verify API and persistence tests.

Accept task ID, base revision, owned paths, dependencies, expected outputs and eval IDs. Return actual evidence, scope diff, unknowns and blockers. Do not push, deploy or modify plugin. No self-approval.
