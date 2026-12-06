---
id: "RULE-05"
description: "Prevent infinite retries and unauthorised scope expansion."
applies_when: ["implementation", "repair", "evals"]
authority: "project_instruction"
status: "active"
load: "on_match"
---

# Bounded Repair

Use evals/loop.md. Maximum three repairs per slice, five slices per invocation; stop on unchanged repeated failure, missing authorisation, environment or scope conflict. Fix root cause, rerun relevant checks and log exact outcomes. No model selection, mandatory subagent, or autonomous external action.
