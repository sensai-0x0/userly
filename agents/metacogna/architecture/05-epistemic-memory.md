# 05 · Epistemic memory and knowledge promotion

## Separate memory domains
| Domain | Contents | Owner |
|---|---|---|
| Working memory | Bounded task context, intermediate results | Individual invocation |
| Execution memory | Checkpoints, progress and recovery state | Individual graph/thread |
| Specialist knowledge | Validated domain findings | Domain owner |
| Canonical project knowledge | Versioned evidence, decisions, requirements and dependencies | Project governance |
| System epistemic memory | Observations, beliefs, counterexamples, evaluations and experiments | MEA under knowledge policy |
| Functional self-model | Capability/reliability estimates and limitations | MEA, independently validated |
| Release registry | Immutable approved runtime manifests | Release service |

Project-scoped knowledge is default. Cross-project learning requires explicit authorisation, purpose limitation, sanitisation/aggregation and review. Never promote raw customer data into shared system knowledge. Checkpoints do not constitute a canonical knowledge database. Use scoped retrieval, versioned references and bounded context; treat retrieved content as untrusted.

## Epistemic record
```yaml
claim_id: claim-001
version: 1
scope: project-example
subject: agent.market_intelligence.intent_router
claim: Explicitly named workflow requests can usually be routed without a model.
status: hypothesis
claim_type: empirical_generalisation
supporting_evidence_refs: [eval-001]
counterevidence_refs: []
source_versions: [router-v1]
confidence:
  kind: uncalibrated
  value: null
  basis: initial observation, insufficient sample
sample_size: null
applicability: explicit workflow requests only
limitations: ambiguous or conflicting requests excluded
alternatives: [workload_mix_changed]
review_at: null
supersedes: null
```

Required fields: identity/version, scope, subject, precise claim, type (observation, inference, hypothesis, rule, verified result), source and counterevidence references, status, applicability, limitations, uncertainty method, timestamps, owner, dependencies, expiry/review policy, supersession. Evidence carries source, time, collection method, quality, permissions, trace/version refs and content digest. Separate facts from interpretation. Never assign numerical confidence from an LLM alone as a calibrated probability.

## Claim lifecycle
```mermaid
flowchart LR
 A[Observation] --> B[Provisional hypothesis]
 B --> C[Evidence assessment]
 C -->|Adequate| D[Supported within scope]
 C -->|Contradiction| E[Challenged]
 C -->|Insufficient| F[Unknown]
 D --> G[Independent validation]
 G -->|Pass| H[Validated]
 G -->|Fail| E
 H -->|New evidence or expiry| E
 E --> C
 E --> I[Superseded or refuted]
```

The MEA may create and revise provisional records; validation policy or authorised independent reviewer promotes claims. Use evidence coverage, source independence, sample quality, applicability and counterevidence checks; do not blindly add or average confidence. Preserve historical versions and negative evidence. When evidence contradicts a prior belief, mark it challenged, identify dependent records and create a targeted reassessment request. Never overwrite original evidence.

## Retrieval and learning
Retrieve scoped claims by agent/component, version, task type, time and relevance; include contradictory/stale records as appropriate. Inject compact summaries with references, not a giant memory prompt. A deterministic gate chooses relevant memory; LLM synthesis only if needed. Log retrieval references and validate access. Apply retention and deletion obligations to original content and derived personal information; audit using permitted metadata. No cross-tenant similarity search unless policy authorises it.

## Epistemic measures
Evidence coverage, unsupported claim rate, contradiction resolution time, stale claim usage, calibrated confidence error (where labelled probabilities exist), duplicate claim rate and independent validation agreement. Missing labels or insufficient data are unknown, never implicitly good. Track metrics by project, version and task stratum.
