# Three positive feedback loops
```python
def fast_feedback(run, evaluation):
    append_event(run, evaluation)
    reinforce_verified_local_practice_or_correct_task(run, evaluation)
    if failure(evaluation): propose_regression_case(evaluation)

def session_close(session):
    events = scoped_events(session)
    reflection = consolidate_successes_failures_corrections(events)
    for lesson in generalisable_lessons(reflection):
        save_candidate(lesson, supporting_event_refs=events.ids)
    checkpoint(session)

def milestone_close(project):
    review = supervisor.compare_baselines_and_outcomes(project)
    for change in review.proposals:
        experiment = independent_regression_test(change)
        if experiment.supports_change: request_human_approval(change, experiment)
    # deployment occurs only after approval and exact hash verification
```
Trigger fast loop on consequential decisions and evaluation outcomes; session loop on close or compaction; phase loop at milestones or meaningful regression. Reinforce demonstrated successes, learn from failures, and avoid self-confirming loops. Bound retries and deduplicate events. Track unnecessary questions, repeated corrections, unsupported claims, retrieval precision, recovery, post-promotion regressions and cost per verified outcome. Roll back or quarantine regressions under authorised policy. Do not automatically share project-specific lessons across projects.
