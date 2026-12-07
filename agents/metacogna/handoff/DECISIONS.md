# Architecture decisions and authority register

| ID | Decision | Status | Enforcement |
|---|---|---|---|
| ADR-001 | Hybrid activation | Accepted | User objective and policy bound all workflow activation |
| ADR-002 | Intelligence on demand | Accepted | Deterministic control; conditional LLM advisors |
| ADR-003 | Memory hierarchy and epistemic promotion | Open | Default to scoped provisional records; no authoritative promotion without independent approved policy |
| ADR-004 | Reflective Self, option B | Accepted | MEA can revise provisional beliefs, challenge conclusions, recommend changes; no independent experiment initiation or operational self-change |
| ADR-005 | CIA experimentation and release scope | Open | No experiment without separate authorisation; no production writes by CIA |
| ADR-006 | Hybrid native/durable messaging | Proposed | Native StateGraph mechanisms locally; durable cross-execution contracts |
| ADR-007 | Separate workers in one codebase | Proposed | Logical boundaries required; deployment choice open |
| ADR-008 | LangSmith for all controlled LLM invocations | Required | Trace and reconcile actual calls, including judges and experiments |

Accepted decisions are carried forward from the conversation and v0.2.0. Other projects must explicitly adopt them. Proposed choices are not authority grants. Where earlier documents show an illustrative workflow that appears to dispatch an experiment directly, the independent authorisation boundary in ADR-004 governs.

For each future decision record: ID, status, owner/role, date, alternatives, rationale, impacted files/contracts, migration, tests, approval evidence and superseded decisions. Store no secrets. A note or model output cannot grant permissions.
