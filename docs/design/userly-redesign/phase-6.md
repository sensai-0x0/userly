# Phase 6: Validation and release

## Objective
Ensure the redesign is coherent, accessible and production-ready.

## Prerequisites
Phase 5 acceptance gate passed and its deliverables available.

## Required experience and scope
Test representative founder, researcher and engineer journeys end to end. Verify permissions, privacy, consent, provenance, error recovery, responsive behaviour, keyboard use and reduced motion. Compare against baseline task success and performance. Remove obsolete UI only after migration verification. Record unresolved gaps and release rollback considerations.

## Deliverables
Validated release candidate, usability findings, regression evidence and release notes.

## Acceptance gate
Required tests pass, critical usability and accessibility defects are resolved, and remaining risks are disclosed.

## Execution rules
- Inspect existing functionality before changing it; reuse coherent components and contracts.
- Keep the application functional throughout. Do not rewrite backend services for cosmetic reasons or fabricate unsupported capabilities.
- Work in a scoped branch; validate before integration. Preserve research governance, tenant isolation and evidence integrity.
- Record decisions, tests, screenshots where relevant, and blockers. Stop at the phase gate; do not silently proceed when it fails.

## Handoff
Summarise completed work, validation evidence, unresolved risks and readiness for the next phase.
