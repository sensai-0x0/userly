# Research methodology

This is the methodology baseline. Changes go through the metacognitive loop and need human approval (see `SUPERVISOR.md`).

## Principles

1. **Decision first.** Every study names the decision it informs.
2. **Evidence over assertion.** A finding cites evidence, and a recommendation cites the findings behind it.
3. **Separate observation from interpretation.** The findings table keeps Evidence, Interpretation and Confidence in separate columns.
4. **Report uncertainty honestly.** No statistical claim without its sample size and method. No invented confidence.
5. **Ethics by default.** Consent, privacy and data minimisation are specified before recruitment.

## Research types (intake classification)

discovery, generative, evaluative, usability, survey, diary, analytics, accessibility, mixed-methods

## Decision-critical intake fields

An intake asks only about fields that are missing from this list:

| Field | Why it matters |
|---|---|
| `product` | What is being studied |
| `decision` | What the research must inform |
| `research_questions` | What we need to learn |
| `audience` | Who we study |
| `research_type` | Which methods apply |
| `constraints` | Timeline, budget and access |
| `privacy_posture` | What data can be collected |

These are optional and enrich the brief: `industry`, `technology`, `success_metrics`, `existing_evidence`, `hypotheses`.

For `mixed-methods`, `components` (at least two single research types) is also critical. Keyword matches in the research questions are offered only as suggestions.

## Method selection (M1)

This table is the source of truth for `src/methods/catalogue.ts`, and a test keeps the two in sync. It was approved by the human on 2026-12-05, combining the earlier doc rows with the code catalogue.

| Need (`research_type`) | Research need | Methods, in recommended order |
|---|---|---|
| `discovery` | Understand users and context | Stakeholder interviews, Contextual inquiry, Journey mapping |
| `generative` | Uncover needs and generate options | Generative interviews, Co-design workshop |
| `evaluative` | Validate a concept | Concept testing, Moderated interviews, Card sorting |
| `usability` | Measure usability | Moderated usability testing, Unmoderated usability testing, Heuristic review |
| `survey` | Measure attitudes at scale | Survey, Segmentation analysis |
| `diary` | Understand behaviour over time | Diary study, Experience sampling |
| `analytics` | Diagnose product analytics | Funnel analysis, Cohort analysis |
| `accessibility` | Assess accessibility | WCAG review, Assistive-technology testing |
| `ai-experience` | Evaluate AI experiences (added whenever an AI need is stated) | Trust calibration testing, Transparency testing, Error-recovery testing |

`mixed-methods` combines the rows named in `components`.

### Conditional artifacts

A conditional artifact is added when the context states its need, or when a selected method needs it as an instrument.

| Artifact | Need |
|---|---|
| `ai-trust-assessment.md` | AI or LLM experience |
| `accessibility-audit.md` | Accessibility requirement (safety: never suppressed by negation) |
| `diary-protocol.md` | Behaviour over time |
| `analytics-instrumentation-plan.md` | Product analytics |
| `regulated-research-protocol.md` | Regulated or clinical research (safety: never suppressed by negation) |

A negation suppresses a need only in `constraints`, and only when it governs the term directly: "No AI features", "without analytics", "AI is out of scope". In research questions and other fields, negation is often the topic itself ("trust results without understanding the AI"), so it never suppresses a need there.

## Sampling (M1)

These rules were approved by the human on 2026-12-05 (`src/sampling/rules.ts`). Every number in a sampling plan comes from one of these rules or from the user.

| Rule | Applies to | Statement | Source |
|---|---|---|---|
| `usability-5-per-segment` | Moderated usability testing | About five participants per distinct user segment per round | Nielsen & Landauer (1993) |
| `interviews-12-then-saturation` | Stakeholder interviews, contextual inquiry, generative and moderated interviews, concept testing | Start with twelve per homogeneous segment, then continue until saturation | Guest, Bunce & Johnson (2006) |
| `cochran-margin-of-error` | Survey | n0 = z²·p(1−p)/e² with p = 0.5, then n = n0 / (1 + (n0 − 1)/N), rounded up. Population, confidence, margin, sampling frame and non-response risks always come from the user. | Cochran (1977) |

- Segments are the `audience` lines. The plan returns them with their source.
- Methods without an approved rule ask the user for a size per segment, recorded in `sample_sizes`. A size that overrides an approved rule, names a method that recruits nobody, names a survey, or names an unselected method is rejected (exit `1`).
- Methods that recruit nobody need no size: journey mapping, heuristic review, segmentation, funnel and cohort analysis, WCAG review.
- `survey_parameters` carries `population`, `confidence`, `margin`, `sampling_frame` and `non_response_risks`; the plan returns the frame and risks beside `n`.
- `constraints` are returned as `limitations`, each traced to `constraints[i]`.

**Saturation** applies to qualitative methods (interviews, usability and accessibility testing, diary and experience sampling, co-design and card sorting, AI-experience testing). It has no numeric stopping rule. Stop when further sessions add no new codes, record when and by whom saturation was judged, and judge it per segment.

## Evidence model

`EvidenceItem { id, source: "<kind>:<ref>", kind, summary, collected_at, confidence: low|medium|high }`

Evidence kinds:
- `doc`: product documentation or a repository
- `analytics`
- `interview`
- `survey`
- `observation`
- `stakeholder`
- `assumption`: an assumption is explicitly not evidence for a finding

## Quality rubric (M2)

Each dimension is scored from 0 to 3:
- alignment
- evidence
- method rigour
- clarity
- ethics and privacy
- actionability

An artifact needs a score of at least 2 on every dimension before it can be marked Approved.
