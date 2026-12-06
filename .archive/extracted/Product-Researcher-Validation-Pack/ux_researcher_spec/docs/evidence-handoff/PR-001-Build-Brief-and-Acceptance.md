---
id: PR-001
date: "2026-12-05"
status: local-proof-verified
project: product-researcher
---

# PR-001 | Research-to-issue build brief and acceptance

## Example
**Finding:** the fictional walkthrough exposed no delivery date before payment.  
**Question:** can a shopper find the estimated arrival date before paying, unaided?  
**Proposed issue:** show the estimate in the order summary. If no estimate is available, show a clear unavailable state rather than inventing a date.  
**Retest:** use the same task and record whether the date is found without prompting. Treat purchase impact as a hypothesis, not a finding.

## One contract
| Field group | Required content and meaning |
|---|---|
| Identity | Versioned schema; project, question, finding and handoff IDs; separate Product and Engineering decision IDs; destination issue and retest IDs |
| Evidence | Source ID, version, fingerprint and a supported observation; data scope; evidence status; impact hypothesis explicitly separate |
| Draft | Intended action, exact allowlisted component and destination, acceptance criteria and retest pointer |
| Authority | Both approvals bind to the digest of the final draft. A changed target, action, evidence or criterion cannot reuse the old approvals. In the local proof the two reviews are fixtures, not authenticated people. |
| Retry | Stable logical key from project, finding, action and destination. Same key and same digest returns the same issue. Same key with different content returns a revision conflict, not a second issue. |

State progression: **evidence checked → draft prepared → Product/Engineering approval → routed once → retest pending**. Block on missing, stale or unsupported evidence; an unsupported claim is not a question for the user. Ask one targeted question only when a legitimate remaining ambiguity changes the action. Do not silently send a draft to a real tracker.

## Acceptance gates
- [x] Valid synthetic evidence and two simulated decisions produce one local issue retaining the source, question, target, criteria and retest pointer.
- [x] Sequential retries and concurrent retries reuse one identity. A changed draft cannot accidentally create a second issue.
- [x] Absent, stale, tampered or disallowed sources; unsupported observations; unauthorised targets/destinations; and missing, rejected or mismatched review records produce no additional issue.
- [x] With unambiguous evidence, there is no question. A two-target conflict produces one specific question and can proceed after resolution and new approvals. Unsupported evidence does not trigger a distracting target question.
- [ ] Human dry run against a manual handoff from the same inputs. No claims of improved delivery speed until measured.
- [ ] Independently verify signed or authenticated approval, access checks, idempotency and unknown-write reconciliation in a nominated sandbox. No production credentials or customer data.

## Next implementation dependency
Complete the human dry run before adding any connector. If it earns a sandbox trial: choose just one existing destination, confirm scope and audience, map the accepted issue fields, and use a service-side idempotency key or explicit reconciliation after ambiguous write. If an external API cannot promise exactly-once creation, record uncertainty and reconcile by stable key before retrying. Separate low-friction evidence observation from privileged publication.

**Specification placement:** use this file as the first example alongside Sensai `architecture/CONTRACTS.md`, reference the gate checks in `evals/BASELINE.md`, and record the local-proof outcome in `plans/STATE.md`. Do not merge into the source archive or a repo without first reconciling its current state.
