---
id: "rf-02-state-authority"
status: "proposed"
discover_when: ["state", "API", "generation"]
---

# rf-02-state-authority

Only validated server events change document stage state. Four states per stage instance; distinguish research readiness, approval and run status. Check revision/run/digest at promotion. No model authorisation; stale/cancelled output cannot promote.
