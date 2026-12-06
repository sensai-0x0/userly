export const GOOD_BRIEF = `---
project: demo
artifact: research-brief
version: 1
author: research-author
derived_from: [context.json, evidence.json]
---

# Research brief: Demo

## Decision
- Decide which onboarding step to redesign first [E1].

## Research questions
- Where do new users abandon onboarding?

## Audience
- New self-serve admins [E1].

## Method
- Moderated usability sessions.

## Evidence
- Stakeholder reports onboarding complaints [E1].
- Docs describe a 5-step flow [E2].

## Assumptions
- Admins are the primary decision makers [E3].

## Risks and ethics
- Recordings need consent.

## Open questions
- What is the current completion rate?
`;

export const GOOD_EVIDENCE = [
  { id: "E1", source: "stakeholder:intake", kind: "stakeholder", summary: "Onboarding complaints", confidence: "medium" },
  { id: "E2", source: "doc:docs/onboarding.md", kind: "doc", summary: "5-step flow", confidence: "high" },
  { id: "E3", source: "assumption:team", kind: "assumption", summary: "Admins decide", confidence: "low" },
];
