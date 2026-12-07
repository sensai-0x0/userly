# Phase 11 — Testing and intelligence evaluations

**Parent:** BE-11 | **Dependencies:** 09, 10; tests begin 00 | **Status:** VERIFIED FOR LOCAL AND APPROVED SYNTHETIC EVALUATION | **Priority:** P0 unless explicitly optional

**Ownership / locations:** `tests/`, `evals/state-management/`, `evals/llm/` and the synthetic operator evaluation script.

## Child tasks

- [x] **BE-11.01 — Run deterministic unit, contract and integration suites.** Acceptance: All required tests pass without live keys.
- [x] **BE-11.02 — Extend EV-SM and intelligence evaluation catalogs.** Acceptance: Versioned fixtures and rubrics for grounding, context, schema and stage awareness.
- [x] **BE-11.03 — Run restart, replay, cancellation and concurrency scenarios.** Acceptance: No data loss or duplicate commits.
- [x] **BE-11.04 — Run controlled live Anthropic evaluations.** Acceptance: Approved budget, model/prompt versions and measured scores.
- [x] **BE-11.05 — Run API load and security regression tests.** Acceptance: Calibrated latency targets and zero critical bypasses.
- [x] **BE-11.06 — Record release evidence and remaining P1/P2 gaps.** Acceptance: Supervisor approves thresholds and evidence.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Verification evidence

| Check | Result |
| --- | --- |
| Root and engine suites | 160 root and 260 research-engine tests passed. |
| Research API | Typecheck, 87 tests and the 33-path OpenAPI check passed. |
| Browser | Chrome passed 29 tests. The opt-in audit capture was skipped. |
| Contracts | Strict backend TypeScript, workflow schema export, archived validators and the 14-test evaluation runner passed. |
| Concurrency and recovery | The local 25-request start and cancel bursts had p95 of 31.3 ms and 16.9 ms respectively. One run and one cancellation committed. Restart, replay, approval checks and fixture isolation passed. The PRD staging targets still require staging evidence. |

The revised prompt passed all five checks in all three synthetic cases with zero critical rubric failures. Claude Haiku 5.5 ran with fixture revision 1, prompt revision 2, output schema revision 2, zero retries and the approved US$0.03 ceiling. Reported usage cost US$0.000418. The earlier approved pass returned valid responses with prompt revision 1 but missed a rubric check in each case, at a reported US$0.000406. The first pass was rejected before inference because the transport schema used constraints unsupported by the provider. The local grader retained those checks throughout. [Provider schema limitations](https://platform.claude.com/docs/en/build-with-claude/structured-outputs)

| Case | Outcome | First delta | Total time |
| --- | --- | --- | --- |
| EV-LLM-01, Ideation | 5/5 checks | 2,422 ms | 2,820 ms |
| EV-LLM-02, PMF | 5/5 checks | 1,612 ms | 2,016 ms |
| EV-LLM-03, Usability | 5/5 checks | 2,027 ms | 2,178 ms |

The evidence supports the proposed fixture threshold of at least 90% passing cases and zero critical violations in this sample. Generalization to other inputs, a hosted latency baseline, scoped worker grants and live Studio remain open. These results do not promote real research or approve a deployment.

The owner accepted the Phase 11 evidence and thresholds on 2026-12-07. Hosted staging measurements remain a Phase 12 prerequisite.
