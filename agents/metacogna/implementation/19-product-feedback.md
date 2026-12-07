# 19 · Project-specific product feedback and upstream notification

Optional integration for Userly or other projects with versioned artifacts. Not required for a general evaluator-only installation. Keep customer product feedback separate from system improvement feedback.

## Durable lifecycle
1. Commit validated outcome and domain event in one transaction. Event carries entity/version, evidence refs, classification, correlation and causation IDs. Delivery is not execution authority.
2. Resolve candidate upstream/downstream artifacts using versioned dependencies; deduplicate and bound traversal. A relationship is not evidence that a change is necessary.
3. Apply deterministic impact rules first. Where interpretation is required, select a traced semantic assessment. Use Send for independent artifact assessments; fan-in by expected IDs.
4. Persist a version-specific ChangeRequest: target owner, expected artifact version, operation, reason, supporting evidence, materiality, policy/approval status and source event.
5. Notify supervisor/main through durable request. If outside current authorised scope, hold pending approval. Revalidate before dispatch. No automatic full lifecycle restart.
6. Execute only the targeted revision; preserve historical versions and use compare-and-swap on current version. Sequence dependent revisions; publish material changes only. Record no-change outcomes.
7. Stop on no material delta, repeated lineage fingerprint, hop/budget limit or unresolved conflict. Escalate rather than suppress contradictions.

## Example
UX evidence challenges assumption A42:v3. Impact assessment proposes reassessing A42 and reviewing requirement R07. The hypothesis specialist receives a scoped request only if approved. A42:v4 is published with evidence, then R07 is reassessed against that version. Unrelated markets and personas remain inactive. The original hypothesis execution remains completed and traceable.

## Verification
Test duplicate event, crash between commit and dispatch, concurrent revision conflict, rejected approval, irrelevant artifact, semantic contradiction, cycle, missing evidence, and downstream revision ordering. Verify no cross-tenant dependency traversal. Ensure MEA receives only authorised execution observations, not unrestricted customer artifacts.
