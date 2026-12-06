---
id: "RULE-04"
description: "Use runtime phase gates and human approvals without bypass."
applies_when: ["gate", "phase", "write", "publish", "live"]
authority: "project_instruction"
status: "active"
load: "on_match"
---

# Gates And Approval

Runtime gates are authoritative; native hooks are supplementary. No external write, survey publication, live instrumentation, consequential decisions or rule promotion without scoped human approval. HOLD is not a retryable coding failure. Engineering PASS is not research PASS. Escalate via SUPERVISOR.md.
