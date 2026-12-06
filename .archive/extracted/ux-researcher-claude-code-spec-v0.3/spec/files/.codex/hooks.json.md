# .codex/hooks.json

**Purpose:** Install native Codex registrations only after fixture tests and installed-version smoke verification.

**Dependencies:** CODEX_HOOK_ADAPTER, TEST_CODEX_HOOKS, CODEX_HOOK_EXAMPLE

**Acceptance:** Actual config remains inactive until harmless installed-Codex smoke tests pass; no duplicate registrations.

**Scope:** optional Codex development harness, not a runtime prerequisite.
