# Phase 10 — Observability and operations

**Parent:** BE-10 | **Dependencies:** 08; instrumentation begins 02 | **Status:** VERIFIED WITH LOCAL TELEMETRY | **Priority:** P0 unless explicitly optional

**Ownership / locations:** Model gateway, SQLite invocation ledger and workflow operator diagnostics.

## Child tasks

- [x] **BE-10.01 — Correlate run, task, attempt and trace IDs.** Acceptance: End-to-end diagnosis without raw sensitive payloads.
- [x] **BE-10.02 — Integrate privacy-filtered LangSmith and OpenTelemetry or existing equivalents.** Acceptance: Trace smoke test; telemetry failure does not corrupt execution.
- [x] **BE-10.03 — Verify atomic budget and concurrency enforcement.** Acceptance: No unapproved invocation beyond reserved limit.
- [x] **BE-10.04 — Expose health, latency, usage and failure metrics.** Acceptance: Operational alerts and readiness checks.
- [x] **BE-10.05 — Document recovery and provider outage procedures.** Acceptance: Operator can diagnose and recover using documented steps.

## Phase gate

All applicable child acceptance criteria verified, relevant regressions pass, evidence and residual risks recorded. Escalate breaking contracts, destructive migrations, external data transfers and budget increases. Do not proceed past unmet blocking dependencies.

## Verification and handover

- FR-10 and FR-13 persist a trace ID with each newly reserved attempt. A task keeps the same trace ID across retries. Operator-only trace and metrics routes expose IDs, latency, usage totals and typed outcomes to the authorised project.
- The SQLite receipt store and local diagnostics supply the telemetry equivalent for the fixture runtime. The observer receives explicit metadata fields after settlement. A failing observer left the gateway result and stored receipt intact. External telemetry exporters remain disabled.
- Concurrent SQLite workers could not exceed the tenant reservation limit. Unknown upstream usage held the reservation through recovery. Project metrics count only the requested project and UTC window.
- Node 24.7 passed 157 root tests. Strict backend TypeScript and the seven-route contract export passed. The [operator runbook](../../../docs/operations/llm-runbook.md) covers readiness, alerts, interruption recovery, feature disablement, credential rotation and rollback.
