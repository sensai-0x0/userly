# FE-09: Intelligence settings

**Status:** PARTIAL · PROFILES AND ADMINISTRATION PENDING

[Verification and open dependencies](implementation-status.md#phase-ledger)

**Dependencies:** FE-08

## Parent task
Expose useful preferences without exposing credentials.

## Child tasks
- [x] **FE-09.01** Display server-reported model capabilities and readiness.
- [ ] **FE-09.02** Offer authorised task profiles and preferences.
- [x] **FE-09.03** Show usage and budget status when available.
- [ ] **FE-09.04** Provide administrative connection status and recovery links.
- [x] **FE-09.05** Handle unavailable providers and policy restrictions.
- [x] **FE-09.06** Keep secrets and provider SDKs out of browser bundles.

## Acceptance gate
Settings reflect actual permissions and capabilities; no secrets in browser storage, logs or assets.

## Verification and handover
- [ ] Inspect existing implementation and retain compliant functionality.
- [ ] Add or update automated tests and run relevant regression suite.
- [ ] Record browser evidence where applicable, including failure states.
- [ ] Document changed files, decisions, unresolved gaps and dependencies.
- [ ] Obtain required review before promoting the phase.
