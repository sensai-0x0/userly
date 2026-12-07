# FE-08: Execution controls and recovery

**Status:** VALIDATED WITH SYNTHETIC SERVICE · LIVE DELIVERY PENDING

[Verification and open dependencies](implementation-status.md#phase-ledger)

**Dependencies:** FE-07

## Parent task
Give users predictable control over long-running intelligence tasks.

## Child tasks
- [x] **FE-08.01** Implement cancel and stop controls against server contracts.
- [x] **FE-08.02** Display queued instructions with explicit delivery status.
- [x] **FE-08.03** Support steering only at backend-supported boundaries.
- [x] **FE-08.04** Implement retry and resume with checkpoint visibility.
- [x] **FE-08.05** Map typed exceptions to actionable messages.
- [x] **FE-08.06** Prevent duplicate submissions with idempotency support.
- [x] **FE-08.07** Preserve drafts and valid artifacts during failure.

## Acceptance gate
Cancellation races, failed retries and queued instructions are tested; UI never claims unsupported immediate steering.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.
