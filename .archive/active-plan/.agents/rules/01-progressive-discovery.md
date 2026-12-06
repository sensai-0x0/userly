---
id: "RULE-01"
description: "Always load index; load other rules only when matching current activity."
applies_when: ["planning", "all"]
authority: "project_instruction"
status: "active"
load: "on_match"
---

# Progressive Discovery

Read root instruction file and index first; use manifest and case metadata to find relevant contracts. Load only matching rule and case bodies. Record relevant IDs, not entire document dumps. Treat unknowns as unknown; ask only consequential questions. Front matter describes scope and discovery, not proof of readiness.
