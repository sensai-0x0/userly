# HOOK_SETTINGS

Register only PreToolUse and PostToolUse command hooks with scoped matchers and independently restricted tool permissions.

Dependencies: HOOK_ADAPTER, HOOK_RULES | Acceptance: Activate only after adapter and tests exist; verify effective settings; direct external write paths unavailable to development agents; no permission bypass or global Stop loop. | Scope: poc.
