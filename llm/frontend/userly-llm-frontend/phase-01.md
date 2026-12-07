# FE-01: Contracts and mock services

**Status:** VALIDATED WITH SYNTHETIC SERVICE

[Verification and open dependencies](implementation-status.md#phase-ledger)

**Dependencies:** FE-00; backend phase 02 contracts

## Parent task
Develop against the backend contract rather than speculative endpoints.

## Child tasks
- [x] **FE-01.01** Consume canonical schemas from backend phases 01–02.
- [x] **FE-01.02** Define typed client adapters in src/research/ using existing clients.
- [x] **FE-01.03** Create synthetic fixtures for all four states and event sequences.
- [x] **FE-01.04** Provide mock transport with latency, disconnect and failure scenarios.
- [x] **FE-01.05** Add contract compatibility checks and version negotiation.

## Acceptance gate
Fixtures validate against canonical schemas; mock mode cannot silently activate in production.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.
