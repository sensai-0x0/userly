# RF-05 — Frontend contract alignment

| Field | Value |
| --- | --- |
| State | **ACCEPTED** on evidence (coordinator, under RD-09) |
| Branch | `refactor/frontend-contracts` from `develop` `877e951` |
| Scope decision | Align with the canonical contracts without a visual redesign. The design programme (`plans/design-2.0`, `feat/dark-mode`, open decision D3) stays with its owner; this phase deletes no route, feature or "unsupported evidence" label. |

## Baseline findings

- The Studio client (`src/research/stage-client.ts`) already validates every response against the `src/workflow` schemas and surfaces only the service's plain-language message and code. No rewrite was needed.
- **Gap:** Settings stored a per-user model choice, but Studio `start` and section `regenerate` never sent it, so the server could not honour or refuse it.
- `stage-client.ts` and `runtime-client.ts` used the Vite-only `@src/` alias, which made them untestable under the Node test runner. Sibling modules use relative `.ts` imports.

## Delivered

| Deliverable | Where | Evidence |
| --- | --- | --- |
| The model choice is sent with start and regenerate using the contract's semantics (omitted = deployment default, `null` = deterministic, a pair = that model) | `src/research/stage-client.ts`, `src/components/workspace/StageWorkspace.tsx` | `tests/stage-client.test.ts` (3, written first and failing before the change); `tests/browser/model-choice.spec.ts` (2) |
| Server holds (`EXTERNAL_TRANSFER_NOT_APPROVED`, `MODEL_SELECTION_UNSUPPORTED`) reach the UI with their own message and code | Existing error path, now covered | `tests/stage-client.test.ts` |
| Client modules importable by Node tests (relative imports, no behaviour change) | `src/research/{stage,runtime}-client.ts` | Typecheck and build |
| The UI needs no graph SDK and references no provider, trace or principal credential | `tests/boundaries.test.ts` | 7/7 |

TDD note: the client unit tests were written first and failed before the change. The browser spec was written after the component wiring and verifies it end to end.

## Gate assessment

| Gate | Status |
| --- | --- |
| Build, typecheck and browser regression | Met (build log) |
| Keyboard and accessibility | Met by the existing journeys and axe checks in the regression suite; no UI structure changed |
| Stream reconnect | Met by the existing `llm-stream` reconnect spec |
| Empty, error and stale states | Met by the existing Studio specs; holds now carry server copy (unit test) |
| Model choice and draft preservation | Met: choice sent (unit and browser); drafts unchanged (existing specs) |
| UI does not require the LangGraph SDK or provider credentials | Met (boundary guard) |
