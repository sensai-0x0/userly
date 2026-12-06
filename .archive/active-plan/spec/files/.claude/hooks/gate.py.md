# HOOK_ADAPTER

Translate PreToolUse and PostToolUse event input into bounded checks against the shared gate engine and local artifact validator.

Dependencies: HOOK_RULES, GATES, VALIDATE, REDACT, RUN_SCHEMA | Acceptance: Reads JSON stdin; ignores unrelated actions; returns event-appropriate structured feedback or exit 2 on pre-action denial; post-action validation never claims rollback; no model, network or raw evidence logging. | Scope: poc.
