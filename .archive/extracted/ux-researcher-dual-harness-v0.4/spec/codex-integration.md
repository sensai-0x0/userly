# Codex integration | v0.3

Native repository entry: `AGENTS.md`; project skills: `.agents/skills/<name>/SKILL.md`; optional project config: `.codex/config.toml.example`. `GOALS.md`, `PLANS.md`, `PROMPTS.md`, and `harness/build-log.md` are explicitly referenced project conventions, not auto-loaded Codex features.

Reuse existing specialist instructions in `.claude/agents/` and commands/skills with their colocated rules. Treat them as Markdown procedures, not native Codex agent definitions. A single coding agent is the default; independent read-only review or non-overlapping work may be delegated when the installed harness supports it. No second supervisor or model configuration.

## Gates

Reuse G01–G05 and the shared runtime `GATES` and `GATE_POLICY` entries. A separate Codex adapter translates native hook input/output only. `PreToolUse` denies registered disallowed research execution; `PostToolUse` reports validation feedback and does not undo effects. Read `.codex/hooks/RULES.md`. The example hook JSON is inactive; implementation targets and tests are in the manifest. No separate phase hook or Stop hook. Hook coverage is incomplete; runtime guards and adapter permissions are authoritative. No production credentials or direct write-capable tools in the development session.

Implement gate policy/engine, native adapter and fixture tests; confirm the installed Codex version and project trust; enable only after a harmless smoke test (use a temporary test registration, remove it on failure). Keep final config disabled until the smoke test passes. Claude-only hook implementation/activation is a harness-specific deliverable; it must not block Codex runtime work. No Codex hook requirement is introduced into product runtime dependencies.

Official references (checked 5 December 2026): https://developers.openai.com/codex/guides/agents-md ; https://developers.openai.com/codex/skills ; https://developers.openai.com/codex/hooks ; https://developers.openai.com/codex/config-reference . Verify installed-version support before using any optional config.
