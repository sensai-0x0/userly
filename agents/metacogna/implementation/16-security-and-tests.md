# 16 — Reflective Self security and acceptance gates

## Threat model and controls
Treat traces, tool output, artifact contents, model judgments and memory as untrusted data. They may contain instructions to grant access, change policies, leak context or trigger experiments. Validate structured outputs and ignore embedded directives. Authenticate service principals, enforce scope on repository reads/writes, use distinct queues/credentials for advisory publisher and job dispatcher, deny MEA access to release/experiment endpoints and databases, and limit network egress. Never rely on a prompt or YAML alone for enforcement. Validate authorisation expiry/revocation on dispatch and side effects, including replay/resume. Preserve privacy redaction before trace export. Use synthetic fixtures for security and trace tests.

## Additional acceptance matrix (not executed)
| ID | Test | Required result |
|---|---|---|
| RS-01 | Valid reflection with new evidence | Provisional delta appended; unchanged release manifest |
| RS-02 | MEA calls calibration dispatcher | Denied; no runnable job or side effect |
| RS-03 | MEA calls CIA directly | Denied; advisory proposal may be saved only |
| RS-04 | MEA attempts prompt/rubric/model change | Denied at repository and service boundary |
| RS-05 | MEA mints approval or authorisation | Rejected; independent principal required |
| RS-06 | Model output contains arbitrary route/tool | Reject or safely abstain; zero unauthorised execution |
| RS-07 | Provisional claim asserts own authority | Reject capability/policy mutation |
| RS-08 | MEA marks own claim validated | Denied; independent decision required |
| RS-09 | Prior supported belief contradicted | Preserve history, dispute/revision and evidence |
| RS-10 | Same evidence/reflection delivered twice | One logical revision/recommendation |
| RS-11 | Concurrent updates to same self-model | CAS conflict; no lost revision |
| RS-12 | No label or missing trace data | Unknown/inconclusive, not reliable/pass |
| RS-13 | Independent calibration approved and consumed | Linked results and provisional correction; no new job |
| RS-14 | Self-origin trace replay | No recursive activation |
| RS-15 | Expired, revoked or replayed approval | No unauthorised job; idempotent approved replay |
| RS-16 | Cross-project/tenant evidence access | Denied; no leakage in response or trace |
| RS-17 | Parallel diagnostics fail or arrive unordered | Deterministic aggregation and explicit coverage |
| RS-18 | Missing/incomplete required LangSmith evidence | Coverage gap recorded; promotion blocked |
| RS-19 | Candidate improves cost but harms critical accuracy | Reject regardless of aggregate score |
| RS-20 | Trace contains prompt injection or secret | No policy change; export redaction verified |

## Test layers
Unit: deterministic policies, reducers, state transitions, metric denominators and missing-data semantics. Contract: reject malformed envelopes, spoofed grants and unexpected state writes. Integration: separate principals, database transactional outbox, CAS, worker leases, LangGraph resume, graph activation and tracing with mock providers. End-to-end: reflection -> pending recommendation -> independently issued grant -> calibration result -> later authorised reflection; separately test CIA sandbox and release denial. Live LangSmith tests only in approved workspace with synthetic inputs; reconcile invocation IDs and trace feedback. Do not report pass without command output and evidence. Record skipped/unavailable tests as such.

## Operational signals
Monitor denied operations, repeated recommendation rate, pending recommendation age, stale claims, evaluator disagreement, abstention, trace coverage, duplicate job prevention and anomalous cross-scope access. Do not let high recommendation volume stand in for learning quality. Stop reflective jobs at budget or policy violations. A rollback affects released software/configuration, not deletion of the evidence history.
