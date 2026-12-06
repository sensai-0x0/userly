# RUNNER

Check shared gates before registered actions and before transactional checkpoint promotion; record outcomes, retries and idempotent outputs.

Dependencies: ROUTER, RUN_SCHEMA, STORE, AUDIT, VALIDATE, GATES | Acceptance: Resuming preserves lineage; denied actions have no side effects; invalid artifacts remain drafts; direct CLI/API use enforces the same policy without Claude Code. | Scope: poc.
