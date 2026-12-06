# Orchestration and recovery
```python
def resume(project):
    verify_runtime_and_permissions()
    state = load_checkpoint(project)
    reconcile_journal_and_artifact_hashes(state)
    task = next_unblocked_task(state)
    if not task: return blocker_report_or_completion(state)
    with bounded_run(task) as run:
        context = discover(task)
        define_acceptance_tests(task, context)
        output = maker.execute(task, context)
        result = assure(output)
        if result.blocked:
            record_failure(run, result)
            enqueue_bounded_repair_or_escalate(task)
        else:
            commit_verified_artifact_atomically(output, result)
        fast_feedback(run, result)
        checkpoint(project)
```
States: BACKLOG, READY, IN_PROGRESS, VERIFYING, VERIFIED, DONE; exceptions BLOCKED, FAILED, DEFERRED, CANCELLED. DONE requires verification and any required approval. Use a single-writer JSONL journal, atomic checkpoint replacement, idempotency keys and replay reconciliation. Quarantine malformed events. Never assume exactly-once delivery. Native hooks should invoke deterministic validators at supported lifecycle boundaries; verify actual hook contracts first. Session interruption must not fabricate completion.
