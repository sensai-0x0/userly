# RF-02 — Integrated data model and contracts

| Field | Value |
| --- | --- |
| State | **ACCEPTED** on evidence (coordinator, under the owner's 2026-12-07 instruction to proceed through all phases) |
| Branch | `feat/integrated-contracts` from `develop` `8da46c2` |
| Depends on | RF-01 |
| Persistence change | None. No table, migration or stored-record change, so no migration or restore is needed for this phase. |

## Delivered (tests written first)

| Deliverable | Where | Evidence |
| --- | --- | --- |
| Versioned capability contracts (`capability-1`): activation, capability definition, processing request/result, change set, field disposition, execution state, intelligence request/result, preference, domain event. All are strict, so unknown fields are rejected rather than dropped. | `src/workflow/capability-contracts.ts` | `tests/capability-contracts.test.ts` (11): fixtures round-trip through JSON without loss, and each invariant rejects its invalid variant |
| Contract fixtures | `tests/fixtures/contracts/capability-1.json` | One valid example per family |
| Field-level accounting: every source field is accounted for exactly once, and missing, duplicate, unknown and review-needed fields are listed | `src/workflow/field-mapping.ts` | `tests/field-mapping.test.ts` (5) |
| Reader/producer compatibility checker | `src/workflow/contract-compat.ts` | `tests/contract-compat.test.ts` (5) |
| D-1: `api/` keeps its tolerant readers, and a consumer contract test proves each one is compatible with the workflow server's producer schema | `api/src/workflow/http-gateway.ts` (`workflowReaders`), `api/tests/unit/workflow-contract.test.ts` | 5 pass; a drift now fails `api` tests |
| D-5 and C11: documentation drift fixed and guarded | `docs/CONTRACTS.md` (4 routes added), `plans/STATE.md` (10 phases from `machine.ts`) | `tests/contract-docs.test.ts` (2) |
| Contract catalogue export | `scripts/export-contracts.ts` (`capability` key) | `bun run contracts` passes |

## Decisions

- **RD-08 (accepted, amended):** `src/workflow` stays the source of truth for workflow, stage and LLM transport. `api/` keeps deliberately tolerant readers instead of importing strict producer schemas, so additive server changes cannot break it, and their compatibility is enforced by test. Importing the strict schemas would have made `api/` brittle without making it any safer.
- TypeScript and Zod are the canonical contract language. No Python boundary was introduced, because RD-02 is still open.

## Results

`bun run typecheck` and `bun run build` pass. Root unit tests: 204/204. `api/`: 92 tests, typecheck and the OpenAPI contract check (33 paths) pass. No UI changed.

## Gate assessment

| Gate | Status |
| --- | --- |
| Reviewed canonical schema and ownership | Met (contracts plus the RF-01 ownership matrix) |
| Validated contract fixtures | Met |
| Compatibility and preservation report | Met: the reader/producer check, field accounting, and no persistence change |
| Zero unexplained losses or unresolved identity mappings | Met: strict schemas reject unknown fields, and accounting reports every field |
| Documented migration, rollback and verified restore | N/A for storage, since nothing changed. Rollback is reverting the PR. |
| No new graph types before this gate | Met |

## Next

RF-03 (backend ownership and ports) is READY. Fixture spikes for RF-04, RF-05 and RF-06 may begin.
