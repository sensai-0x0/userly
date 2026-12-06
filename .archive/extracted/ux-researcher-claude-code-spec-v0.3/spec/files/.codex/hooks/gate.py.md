# .codex/hooks/gate.py

**Purpose:** Translate Codex pre/post hook JSON to the shared runtime gate evaluator and redacted validation feedback.

**Dependencies:** CODEX_HOOK_RULES, GATES, VALIDATE

**Acceptance:** Registered HOLD/BLOCK denied before execution; unrelated actions no-op; no raw logs or model calls.

**Scope:** optional Codex development harness, not a runtime prerequisite.
