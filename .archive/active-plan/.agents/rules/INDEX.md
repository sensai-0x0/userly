# Rules discovery index

These are project Markdown instructions, not native Codex execution-policy `.rules` files. Root AGENTS.md and CLAUDE.md explicitly direct agents to this index. Read 01 always; load others when triggers match. They do not override user authority, sandbox or runtime gates.

- `01-progressive-discovery.md` | Always load index; load other rules only when matching current activity. | triggers: planning, all
- `02-eval-integrity.md` | Protect acceptance tests and evidence from reward hacking. | triggers: tests, evals, repair, review
- `03-evidence-privacy.md` | Enforce provenance, consent, isolation and redaction. | triggers: research, repository, evidence, privacy, live
- `04-gates-and-approval.md` | Use runtime phase gates and human approvals without bypass. | triggers: gate, phase, write, publish, live
- `05-bounded-repair.md` | Prevent infinite retries and unauthorised scope expansion. | triggers: implementation, repair, evals
- `06-handoff-and-learning.md` | Preserve shared state and human-governed positive feedback. | triggers: handoff, refresh, learning, parallel
