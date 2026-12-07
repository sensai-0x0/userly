---
id: "rf-01-boundaries"
status: "proposed"
discover_when: ["architecture", "migration", "plugin"]
---

# rf-01-boundaries

Keep the standalone sensai-ux plugin read-only. One authoritative runtime/store/contract, no permanent dual writes. Preserve user changes and source archives; no remote or production changes. Scope every task to explicit paths; use isolated worktrees for disjoint work.
