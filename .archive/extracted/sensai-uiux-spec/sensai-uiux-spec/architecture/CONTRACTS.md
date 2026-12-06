# Canonical contracts
Use strict Pydantic models and exported JSON Schema; reject unknown fields unless an explicitly versioned extension allows them. Use prefixed UUIDv7 or ULID identifiers, external IDs separately namespaced. UTC instants plus IANA timezone when local time matters.

```python
Output = {schema_version, output_id, task_id, run_id, trace_id, project_id,
          producer, created_at, payload_type, payload_version, payload,
          claim_refs, evidence_refs, assumption_refs, evaluation_refs,
          privacy_class, retention_policy, supersedes}
Claim = {claim_id, statement, scope, kind, support_refs, conflict_refs, status}
Evidence = {evidence_id, source_ref, source_hash, observed_at, retrieved_at,
            consent_scope, classification, transformation_lineage}
Evaluation = {evaluation_id, output_id, output_hash, evaluator_id,
              evaluator_version, criteria_results, disposition, blockers}
Decision = {decision_id, task_id, rationale, alternatives, authority, timestamp}
Approval = {approval_id, subject_hash, scope, authorised_human, timestamp}
Event = {event_id, event_type, task_id, run_id, timestamp, payload_ref}
```

Claim kinds: observation, self_report, inference, hypothesis. Status: proposed, supported, validated, contradicted, superseded. Validation requires domain-specific evidence sufficiency, not model agreement. Keep generation, validation, evaluation, approval and outcome statuses separate. Results: pass, fail, warning, not_run, not_applicable. Required checks cannot be skipped.

Artifact types: PROJECT_BRIEF, STAKEHOLDER_MAP, UX_INVENTORY, RESEARCH_PLAN, USER_SEGMENTS, PERSONA_HYPOTHESES, SURVEY_INSTRUMENT, INTERVIEW_GUIDE, RECRUITMENT_PLAN, RESEARCH_DATASET, PERSONA_REPORT, JOURNEY_MAP, FINDINGS_REPORT, UX_RECOMMENDATIONS, RESEARCH_EVALUATION, AGENT_EVALUATION, PHASE_REVIEW, SKILL_CHANGE_PROPOSAL, METACOGNITIVE_REVIEW.

Markdown artifacts use YAML frontmatter containing artifact_id, version, type, project_id, status, source_refs, dependency_refs and content hash (hash canonical body, excluding hash field). Persist revisions immutably. Invalidate dependent outputs when source versions change or consent is revoked.
