---
id: DOCUMENT-LIFECYCLE
title: Documentation execution lifecycle
keywords: [execution-state, status-reason, document-revision, invalidation, readiness]
depends_on: [ADR-0003]
status: implemented
evals: [EV-SM-01, EV-SM-02, EV-SM-09, EV-SM-10, EV-SM-11, EV-SM-12, EV-SM-17, EV-SM-18]
---

# Document lifecycle

| Contract | Module |
| --- | --- |
| Stages and their phase grouping | `src/workflow/lifecycle.ts` |
| Execution states, reasons, events and transitions | `src/workflow/execution.ts` |
| Pure reducer | `src/workflow/execution-reducer.ts` |
| Documents, sections, readiness and Markdown export | `src/workflow/documents.ts`, `src/workflow/document-render.ts`, `src/workflow/stages/*.ts` |
| Context items and classification | `src/workflow/context.ts` |

## Rules

- `FINISHED` requires the latest document revision to pass deterministic validation.
- Document revisions are append-only. Each section records its `origin`, which is `template`, `model` or `user`, and the `inputRevisions` it was produced from.
- Regenerating a section never replaces a section whose origin is `user`, unless the user asks for that specific section to be regenerated.
- When a recorded input changes, every `FINISHED` stage that consumed it moves to `INACTIVE/STALE`, with a reason that names the input. Content is kept and nothing is regenerated automatically.
- A finished survey plan is not a finished survey. The readiness fields keep documentation and research apart.
