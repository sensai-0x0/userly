---
description: "Run specification checks and available deterministic tests, then report blockers."
disable-model-invocation: true
---
Read `.claude/commands/ux-validate.rules.txt` and `spec/manifest.json`; run specification checks and available deterministic tests, then report blockers.

Dependency IDs: `SK_VALIDATION_PROCEDURE`. User arguments: $ARGUMENTS. Use existing deterministic tools first; if missing, report or implement only within authorised scope.

For relevant research execution/finalisation, use the shared G01–G05 policies in `spec/hook-gates.md`; if not implemented, remain in planning/draft mode and report the missing dependency. Do not require runtime gates for unrelated implementation work.
