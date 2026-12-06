# Autonomous discovery and question gate
```python
def resolve(need, context):
    if authorised_current_evidence(context, need): return resolved(need)
    for source in permitted_sources(need):
        result = inspect(source, bounded_budget=True)
        if sufficient(result): return resolved_with_provenance(result)
    if reversible_low_risk_assumption(need): return log_assumption(need)
    if not blocks_next_action(need): return defer(need)
    return ask_one_focused_question(need, recommended_default=True)
```
Required consent and irreversible actions bypass assumption logic and require approval. Inspect README, manifests, UI routes, existing research and approved project memory. Track each information need with ID, reason, attempted sources, status and next action. Never repeat a question merely because the user says they do not know. Distinguish documented goals from observed implementation. Log unnecessary interruptions as evaluation events.
