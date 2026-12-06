---
project: butler
artifact: research-brief
version: 1
author: research-author
derived_from: [context.json, evidence.json]
---

# Research brief: Butler quiet-cue usability

## Decision
- Decide whether to keep the quiet status-chip cue or move to a more visible suggestion surface [E5].

## Research questions
- Do users notice the quiet cue when a next step is available?
- Does asking for the reason change whether users accept a suggestion?
- When does a cue feel like an interruption?

## Audience
- Developers who repeat workflows across an IDE, an agent harness and a browser [E1].

## Method
- Moderated usability sessions on the macOS and Chrome prototypes with think-aloud.
- Tasks seeded with repeated workflows; observe noticing, reason requests and choices.

## Evidence
- The interaction contract is quiet cue, reason on request, explicit choice [E1].
- The cue must not steal focus and must be fully keyboard reachable [E2].
- The team has set latency targets for the chip and the panel [E3].
- Learning is opt-in and user-scoped, so sessions must start with learning off [E4].

## Assumptions
- Focused users prefer an unobtrusive cue over inline suggestions [E6].

## Risks and ethics
- Session recordings must exclude URLs and document content.
- Participants opt in to learning explicitly and can delete learned state.

## Open questions
- How many sessions are needed before patterns stabilise?
- Should sessions include a screen-reader user to test the WCAG 2.2 contract?
