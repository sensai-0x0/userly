# Refactor guard rules

Read `harness/REFACTOR-HOOKS.md`. Never change this guard, baseline eval or policy to obtain a pass. No network, model calls or payload logging; PreToolUse only checks direct edits and PostToolUse provides advisory JSON syntax feedback. Existing research runtime remains authoritative. Do not enable until fixture and installed-version smoke tests pass.
