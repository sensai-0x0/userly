---
id: ERROR-RECOVERY
title: Exceptions and recovery
keywords: [exceptions, retry, backoff, repair, cancellation, interrupted-run]
depends_on: [ADR-0003]
status: implemented
evals: [EV-SM-13, EV-SM-14, EV-SM-15, EV-SM-20]
---

# Error recovery

The catalogue lives in `src/workflow/exceptions.ts`. Each code has a kind, an HTTP status, a retry flag, a maximum number of attempts, a message for the user and a recommended action.

| Kind | Codes | Stage effect | Recovery |
| --- | --- | --- | --- |
| hold | `MISSING_CONTEXT`, `APPROVAL_REQUIRED`, `REVISION_CONFLICT` | Stays `ACTIVE` with a waiting reason, or the request is refused | Answer, approve or reload |
| cancel | `CANCELLED` | `INACTIVE/CANCELLED` | Start again. The last checkpoint is kept. |
| transient | `MODEL_TIMEOUT`, `RATE_LIMITED`, `PERSISTENCE_FAILURE` | `ERROR/FAILED` once retries are used up | Bounded backoff with jitter |
| repairable | `INVALID_MODEL_OUTPUT`, `SCHEMA_VALIDATION_FAILED` | `ERROR/FAILED` once repair is used up | A targeted repair of the failing sections only |
| fatal | `MODEL_UNAVAILABLE`, `TOOL_UNAVAILABLE`, `AUTHORIZATION_DENIED`, `UNEXPECTED_ERROR` | `ERROR/FAILED` | No automatic retry. Reset, reconfigure or ask for access. |

## Rules

- Cancellation is passed to the provider through an `AbortSignal`. The runner rejects late results from cancelled or superseded runs by `runId`.
- When the server starts, it marks any run left `running` as `interrupted` and moves its stage to `ERROR/INTERRUPTED`. Retrying resumes from the last checkpoint.
- Error responses carry a code, a plain-language message and the missing fields. They never include prompts, credentials, payloads or stack traces.
