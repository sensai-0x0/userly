# FE-11: Live backend integration

**Status:** BLOCKED · BE-12 AND AUTHORIZATION

[Verification and open dependencies](implementation-status.md#phase-ledger)

**Dependencies:** FE-10; backend phase 12 handover and explicit approval

## Parent task
Replace mocks with verified production transport after backend handover.

## Child tasks
- [ ] **FE-11.01** Require backend phase 12 handover and explicit integration approval.
- [ ] **FE-11.02** Verify authentication, tenant isolation and API compatibility.
- [ ] **FE-11.03** Exercise real task, streaming, artifact and recovery journeys.
- [ ] **FE-11.04** Test network failures, rate limits and expired sessions.
- [ ] **FE-11.05** Validate capability flags and deployment configuration.
- [ ] **FE-11.06** Remove or isolate development-only fixtures.

## Acceptance gate
Live end-to-end journeys pass with controlled model budgets; no silent fallback to mocks.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.
