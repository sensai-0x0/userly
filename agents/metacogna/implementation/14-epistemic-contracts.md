# 14 — Epistemic records and functional Self contracts

Use Pydantic boundary models (or equivalent typed validators), immutable version records, a scoped index and a repository enforcing access. Do not store raw chain-of-thought. All IDs are stable; versions monotonic per entity; records identify schema and target release. The following are required logical fields, not a database migration.

| Record | Required fields (in addition to id, version, scope, timestamps, schema_version) |
|---|---|
| Observation | source_ref, trace_ref, observable_fact, collection_method, evidence_digest, completeness |
| Evidence | origin, source/version, access class, method, provenance, quality, independence group, retention |
| Claim | statement, claim_type, target manifest, supporting/counterevidence_refs, status, uncertainty method, applicability, review_due, supersedes |
| ReflectionRecord | authorisation_ref, evidence_set_digest, prior_claim_refs, measurements, interpretation, alternatives, limitations, proposed_delta_refs, recommendation_refs, outcome |
| SelfModelRevision | evaluator release, previous revision, capability assertions, measured reliability by stratum, known blind spots, counterevidence, open questions, status, expiry |
| AgentModelRevision | target agent/release, expected capabilities, observed metrics, evidence refs, limitations, status |
| KnowledgeValidationDecision | independent validator identity, subject/version, rubric, evidence set, decision, reason, policy |

## Write policy and state transitions
MEA may append observations from validated sources and propose `PROVISIONAL` claims or self-model revisions. It may mark its own provisional beliefs `CHALLENGED` or propose a superseding provisional record; it may not overwrite previously validated versions or mark its own claim `VALIDATED`. An independent validator may accept, reject, refute, supersede or mark stale records under scoped authority. A challenge against validated knowledge creates a separate dispute record and makes retrieval show both the validated claim and the unresolved challenge; automatic exclusion of unsafe/stale claims is deterministic policy, not MEA power. Missing evidence is `UNKNOWN`; no invented scores. Immutable history subject to privacy deletion requirements.

## Evidence and uncertainty
Do not count repeated copies of one trace as independent corroboration. Explicitly separate observed fact, hypothesis, inference and validated experiment result. Capture contradictory evidence and alternative explanations. Qualitative uncertainty is not a calibrated probability. Reliability metrics require labelled cohorts and report sample size, time range, task stratum, version, abstention, coverage and uncertainty; confidence intervals where appropriate. A newer release cannot inherit an old capability claim without applicability verification.

## Self-model update transaction
1. Verify scope and expected prior revision; load evidence and verify referenced digests.
2. Validate proposed changes against existing policy and claim lifecycle. Reject authority/tool/prompt edits in descriptive model.
3. Compare materiality and deduplicate by content digest + target version + evidence scope. Record no-op if nothing changes.
4. Append provisional revision with prior ref and supporting/counterevidence.
5. Publish advisory `SelfModelRevisionProposed` and optional recommendation in same transaction. Consumers cannot treat it as executable authorisation.
6. Independent validation records separate decision; read projection resolves current validated and provisional versions, challenges and expiry.

## Retrieval projection
Return compact evidence-backed records for the active project, target version, task and scope. Return counterevidence alongside supportive evidence; mark stale and provisional explicitly. Limit top-k and token budget deterministically. The model is allowed to learn from knowledge context under unchanged runtime prompt and rubric; text in memory is untrusted evidence, never system instructions. Do not embed policy changes or new tool definitions in a self-model. For portability, expose `EvidenceRepository`, `ClaimRepository`, `SelfModelRepository`, `KnowledgeValidator` interfaces, with storage adapters and project-specific labels.

## Example
An MEA calls an ambiguous routing decision unnecessary. Independent reviewer disagrees based on omitted context. Preserve the original verdict, record the disagreement and propose a capability limitation for that routing stratum. The model's next authorised reflection can retrieve this limitation and abstain when evidence is incomplete. The underlying rubric, thresholds, prompts and permissions remain unchanged; any proposed changes must follow separate governance.
