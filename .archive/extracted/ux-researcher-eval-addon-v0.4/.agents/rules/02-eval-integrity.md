---
id: "RULE-02"
description: "Protect acceptance tests and evidence from reward hacking."
applies_when: ["tests", "evals", "repair", "review"]
authority: "project_instruction"
status: "active"
load: "on_match"
---

# Eval Integrity

Never rewrite expected values, remove checks, mark skipped/xfail as pass, mock the unit under test, or use fabricated output. Test actual runtime outcomes with independently specified fixtures, negative controls, and exact assertions. Change oracle only with documented reviewed contract change; rerun affected regression tests.
