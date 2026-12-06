# Memory and authority
Separate research participant evidence, project knowledge, engineering lessons and explicitly authorised preferences. Tiers: working, episodic, reflective, candidate, approved, phase review. Phase review is an aggregation process, not superior authority.

```python
def retrieve(query, scope, actor):
    records = store.search(query)
    records = filter_permissions_and_scope(records, actor, scope)
    records = exclude_revoked_or_expired(records)
    return rank_by_authority_relevance_freshness(records)

def promote(candidate, approval):
    require(candidate.evidence_refs and candidate.regression_results)
    require(independent_review_passed(candidate))
    require(valid_human_approval(approval, candidate.hash, candidate.scope))
    append_versioned_approved_record(candidate)
```
Current governing instructions and explicit user decisions take precedence within their authority. Candidate lessons are labelled provisional and cannot govern execution. Raw participant records never enter shared engineering memory. Compact repeated events without losing consequential decisions. Retire stale lessons; propagate withdrawal to derived artifacts and indexes. Audit metadata must not retain withdrawn personal content unnecessarily.
