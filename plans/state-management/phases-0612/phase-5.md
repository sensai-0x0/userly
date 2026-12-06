---
id: SM-P5
title: Lifecycle expansion
stage: implementation
wave: D
source_sections: [§3, §4 Stages 2–6, §6]
depends_on: [SM-P4]
parallel_with: [SM-P6]
status: complete
keywords: [behaviour-profiles, document-schemas, discovery, pmf, poc, usability, deployment-readiness, concurrency]
evals: [EV-SM-04, EV-SM-07, EV-SM-08, EV-SM-10, EV-SM-22]
---

# Phase 5: Lifecycle expansion

## Goal

Add the remaining five stages as configuration, meaning behaviour profiles, document schemas and templates, on top of the engine proven in phase 4. This phase must not fork the workflow engine.

## Entry criteria

- The Ideation slice from phase 4 is verified end to end.

## Tasks

Add one profile, one schema and one set of templates per stage. Each stage is a separate task and can be worked on in parallel, since each has its own files.

| Stage | Phases (D-1) | AI role | Documents (§4) |
| --- | --- | --- | --- |
| Discovery | `context`, `survey` (G01–G02) | UX researcher | Current-state assessment, research brief, segments and personas, JTBD hypotheses, research questions, interview guide, survey documentation, evidence-gap register |
| PMF | `pmf` (G03) | Market researcher | Problem and market hypotheses, alternatives analysis, validation criteria, experiment plans, demand assessment method, PMF documentation |
| POC | `design`, `development` (G04) | Product and design reviewer | POC scope, user journeys, feature-to-goal map, prototype evaluation plan, research dependency graph, acceptance criteria |
| Usability | `usability`, `synthesis` (G04) | Usability researcher | Protocol, recruitment criteria, task scenarios, accessibility plan, measurement framework, findings and recommendation templates |
| Deployment | `deployment` (G05, planning only) | Continuous improvement researcher | Handover, feedback strategy, analytics event taxonomy, instrumentation requirements, continuous research plan, improvement roadmap |

For each stage:

1. Write the profile, defining all 17 fields. `prohibitedActions` must include real collection, external writes and publication.
2. Write the document schema and decide which sections are templates and which are model-generated.
3. Declare its context inheritance: which upstream items are required and which are optional.
4. Map its readiness to the existing gate checks, keeping documentation completion separate from research completion (§6).
5. Reuse existing engine capabilities where they apply. Survey instruments and personas should use the `sensai-uiux` methods and sampling output, not duplicate it.

Also:

- Allow independent stages to run concurrently, so one stage's `ACTIVE` state never blocks another unrelated stage (§4).
- Make sure every generated hypothesis, persona or expected finding has `classification: generated_assumption` (§6).

## Tests to write first

- Registry coverage: every lifecycle stage resolves to exactly one profile, and every profile parses (EV-SM-04).
- Golden fixture outputs per stage that validate against their schemas (EV-SM-08).
- Per stage, a test that a document can be `FINISHED` while `researchReadiness` is `not_started` (EV-SM-10).
- Missing optional context for each stage produces explicit unknowns, not a hold (EV-SM-07).
- A Playwright test that runs all six stages on a synthetic fixture project with the deterministic provider (EV-SM-22).

## Deliverables

Five profiles, five schemas with templates, the inheritance map, and the per-stage tests.

## Exit criteria

- All six stages run end to end in the browser.
- No stage-specific branching has been added to the runner or reducer. Check with a review and `grep`.

## Risks

- **Overlapping deployment and live scope.** Profiles must never call deployment, instrumentation or collection tools (D-7).
- **Repeated prompt text.** Shared policy text lives in the global layer only.
