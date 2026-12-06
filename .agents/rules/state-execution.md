---
id: RULE-STATE-EXECUTION
title: Research studio execution rules
applies_to: [src/workflow/execution*.ts, src/workflow/stages/, server/stage-*.ts, src/components/workspace/]
evals: [EV-SM-01, EV-SM-03, EV-SM-05, EV-SM-09, EV-SM-10, EV-SM-11, EV-SM-15, EV-SM-17]
---

# Research studio execution rules

1. **The application owns state.** All execution changes go through `reduce()` in `src/workflow/execution-reducer.ts`. Never write a `StageExecution` by hand, and never let model output choose a transition.
2. **FINISHED means validated.** Only `validateDocument()` passing can satisfy `COMPLETE`. A model saying it is done counts for nothing.
3. **Holds are not errors.** `MISSING_CONTEXT`, `APPROVAL_REQUIRED` and `REVISION_CONFLICT` keep a stage waiting or refuse the request. `CANCELLED` returns the stage to `INACTIVE`. None of them leads to `ERROR`.
4. **Documentation is not research.** A finished document is a plan. Never set `researchReadiness`, evidence or publication fields from document state, and never classify generated content as `observed_evidence`.
5. **No automatic model call.** Opening, navigating to, inspecting, validating or invalidating a stage must not call a provider.
6. **Respect user text.** Sections with `origin: user` are kept unless that exact section is targeted. Edits are revision-checked, and a losing edit is kept as a `conflict_copy`.
7. **Bound every retry.** Retry only according to `exceptionCatalogue` and the profile's `recoveryPolicy`. Never retry `AUTHORIZATION_DENIED` or configuration failures.
8. **Fence untrusted content.** Project and retrieved text reaches a model only through `fence()` in `src/workflow/instructions.ts`. Policy layers stay static.
