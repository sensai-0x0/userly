# FE-06: Living artifacts

**Status:** VALIDATED LOCALLY · REVIEW PENDING

[Verification and open dependencies](implementation-status.md#phase-ledger)

**Dependencies:** FE-05

## Parent task
Make research outputs editable, persistent and reviewable.

## Child tasks
- [x] **FE-06.01** Reuse workflow document and artifact contracts.
- [x] **FE-06.02** Render supported structured research outputs and safe Markdown.
- [x] **FE-06.03** Support section-level refinement and selection-aware actions.
- [x] **FE-06.04** Implement save status, version comparison and conflict handling.
- [x] **FE-06.05** Distinguish provisional, validated and approved artifacts.
- [x] **FE-06.06** Expose approval actions only when permitted.
- [x] **FE-06.07** Support export using existing backend capabilities.

## Acceptance gate
Edits survive reload; conflicting changes are not overwritten silently; approval remains server-authorised.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.
