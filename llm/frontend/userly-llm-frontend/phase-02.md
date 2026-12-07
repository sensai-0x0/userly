# FE-02: Intelligence state management

**Status:** VALIDATED WITH SYNTHETIC SERVICE · TENANT HANDOVER PENDING

[Verification and open dependencies](implementation-status.md#phase-ledger)

**Dependencies:** FE-01

## Parent task
Maintain server-authoritative state and separate presentation state.

## Child tasks
- [x] **FE-02.01** Reuse workflow execution reducer and machine where appropriate.
- [ ] **FE-02.02** Scope cache and conversation state by tenant, project, stage and run.
- [x] **FE-02.03** Implement event sequence deduplication and stale-event rejection.
- [x] **FE-02.04** Reconcile snapshots after reconnect and reload.
- [x] **FE-02.05** Separate draft input, selection and panel state from durable execution state.
- [x] **FE-02.06** Test concurrent runs and project switching.

## Acceptance gate
Reload and out-of-order events converge to server state; no cross-project leakage.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.
