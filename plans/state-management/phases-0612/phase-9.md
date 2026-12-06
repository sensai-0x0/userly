---
id: SM-P9
title: Release readiness and handover
stage: release
wave: F
source_sections: [§21, §22, §23, §9 longer-term]
depends_on: [SM-P8]
status: complete
keywords: [definition-of-done, documentation, independent-review, final-report, plugin-handoff]
evals: []
---

# Phase 9: Release readiness and handover

## Goal

Close the work against base.md §22, make the documentation match the implementation, and hand over with an honest report.

## Entry criteria

- Phase 8 exit criteria are met.

## Tasks

### 9.1 Documentation reconciliation (§21)

- Update `plans/STATE.md` (see D-4), `docs/CONTRACTS.md`, `plans/AI-BEHAVIOUR.md`, `plans/DOCUMENT-LIFECYCLE.md`, `plans/ERROR-RECOVERY.md` and `README.md` so they describe how the system actually works.
- Add the critical rules to `.agents/rules/` and reference them from AGENTS.md:
  - the LLM never mutates state
  - holds are never ERROR
  - document completion is not research completion
  - no automatic model call in INACTIVE
- Keep the root agent instructions short.
- Update `plans/GAPS.md` and close the gaps this work addressed: `REFRESH`, part of `RUNNER`, and idempotency actor binding.

### 9.2 Definition of done (§22)

Walk through all 15 items and record evidence for each: a file, a test or an observed run. If an item lacks evidence, record it as not done, and do not mark it complete.

### 9.3 Independent review

- Get a code-reviewer pass over the full diff and resolve material findings within the repair limit.

### 9.4 Final report (§23)

Cover:

- a summary
- architecture changes and why they were made
- lifecycle capabilities
- state machine and AI behaviour changes
- data model and API changes
- frontend changes
- actual eval results
- limitations, including live-model verification status and the D-1…D-7 outcomes
- how to run and verify the system

### 9.5 Future work (base.md "longer-term product opportunity")

Record what would let new research domains reuse the engine, without building it:

- profiles, schemas and completion criteria are configuration
- the engine is domain-agnostic

## Exit criteria

- The definition of done is evidenced item by item.
- The report has been delivered.
- **Stop, then ask the user about the Claude plugin**, as base.md requires.
- No commit, push or deploy without explicit authorisation.
