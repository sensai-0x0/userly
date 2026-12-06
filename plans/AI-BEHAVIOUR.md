---
id: AI-BEHAVIOUR
title: Stage-specific AI behaviour
keywords: [behaviour-profile, instructions, provider, model-budget]
depends_on: [ADR-0003]
status: implemented
evals: [EV-SM-03, EV-SM-04, EV-SM-05, EV-SM-06, EV-SM-07]
---

# AI behaviour

Each lifecycle stage has one behaviour profile, which the contract `src/workflow/behaviour.ts` defines. The profile instances live in `src/workflow/stages/`, and `src/workflow/behaviour-registry.ts` routes to them deterministically.

## Rules

- The model proposes content only. The runner enforces `prohibitedActions`; mentioning them in the prompt is not what enforces them.
- `src/workflow/instructions.ts` composes the instructions in this order: global policy, stage profile, operation, validated context, existing document, user corrections, output schema. Retrieved content always sits inside data fences.
- `src/workflow/questions.ts` decides which questions to ask. A question is asked only when its answer is unknown, cannot be derived and is critical to the decision. A missing optional answer becomes an explicit unknown.
- These operations never call a model: opening a stage, checking prerequisites, checking transitions, checking permissions, finding stale dependencies, validating against schemas and showing saved results.
- The `deterministic` provider fills template sections and labels them `origin: template`. A model provider is used only when the server configures one (`server/model-provider.ts`, interface in `server/generation.ts`). No provider is bundled yet, because adding `@anthropic-ai/sdk` needs approval. Without one, `model` sections are filled from their templates and labelled `origin: template`, so they are never presented as model analysis.
