# Workflow model operations

The workflow process is the model gateway owner. The research API keeps its existing project- and job-specific role boundaries. Use the same workflow database and tenant ID when restarting the service so the attempt ledger and event streams remain available.

## Readiness and diagnosis

1. Check `GET /api/v1/health/ready`. A disabled model reports ready with template generation. The mock reports available in a supported local environment. A selected live adapter reports unavailable while production Studio transfer policy remains closed.
2. Use a scoped operator bearer for `GET /api/v1/projects/:id/llm/diagnostics` and `/llm/metrics`. Metrics cover the UTC day and report reserved, successful, failed and cancelled attempts, reserved and billed cost, unknown receipts and latency count, sum and maximum. Use the trace route on an individual run to inspect the outcome.
3. Match the run ID from Studio, the task ID from `task.started`, and attempt and trace IDs from `GET /api/v1/projects/:id/runs/:runId/trace`. Repeated attempts on a task share the same trace ID and each has its own attempt ID. Records from before trace capture can have a null trace ID.
4. Alert on unavailable readiness in environments where inference is expected. Investigate unknown usage, budget exhaustion and oldest active attempts reaching their documented deadline. Compare latency against the evaluation baseline for the same model and task. Trace data contains only IDs, durations, outcome codes and usage status.

## Recovery

- After an outage, leave the workflow database in place and restart one workflow process. Documentation runs interrupted by the stop become `ERROR/INTERRUPTED`. A scoped author can retry an eligible stage from its checkpoint using a fresh command key. Pending questions remain eligible for input. Reconcile unknown usage from provider receipts before resetting or increasing a budget.
- To disable inference, set `LLM_ENABLED=false` in the workflow process and restart. Validated documents, approvals, durable event history and the reservation ledger remain available. Template generation and existing reads stay available. Check readiness and replay a completed run before returning the service to use.
- To rotate a workflow bearer, update its SHA-256 digest in the private principal file, retain only the intended project scopes and restart. Verify the old bearer receives 401 and the replacement has the intended access. Rotate model credentials through the workflow service's secret injection.
- Separate application rollback from database rollback. Test the reader against a copy of the database before deploying an older binary. A reader that rejects a newer schema must not boot on that data. Restore a separately validated backup only with the owner’s approval and an agreed recovery point.

The local trace store and operator endpoints provide the active telemetry. External exporters require scoped approval. The gateway completes attempt settlement before calling any optional observer, and observer errors do not alter the outcome.
