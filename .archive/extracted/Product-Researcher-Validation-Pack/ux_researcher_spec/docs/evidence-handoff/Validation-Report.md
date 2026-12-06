---
date: "2026-12-05"
status: offline-comparison-passed
project: product-researcher
---

# Validation report | One finding to one issue

**Decision: ready for a human dry run; not ready for a live connector.**

The newest Claude Code specification and the exact source pre-PRD are included in this pack. The archive integrity, all 165 manifest entries and 435 dependency edges were independently checked for consistency, missing references and cycles. The original specification's manifest remains unchanged.

## Observed offline

| Matched case | Scripted manual-checklist reference | Assisted implementation |
|---|---|---|
| Clear checkout target | One valid issue; no question | Same fields, target and result; retry reused issue |
| Two plausible checkout screens | One clarifying question, then one valid issue | Same question count and approved target; retry reused issue |
| Unsupported conversion claim | Blocked; no question or issue | Blocked before target clarification; no issue stored |

The three cases matched the predeclared outcome. The 17 regression tests passed, including concurrent duplicate protection, stale or changed source blocking, mismatched approvals and refusal of real destinations. There were no external writes, model calls or customer records. Source, exact component, acceptance criteria and retest are preserved on accepted issue records.

The manual path is a scripted reference, **not a human session or independent product/engineering approval**. Active review time, rework and usability impact were not measured. SQLite uniqueness does not prove an external API is idempotent. Fixture text is exact-match evidence, not general semantic claim verification.

## Reconciliation with the current spec

| Spec contracts | What the local slice supports | What remains open |
|---|---|---|
| PROVENANCE / EVIDENCE / STALE | Known fixture versions, fingerprint and supported observation | Approved repo and live study intake; provenance semantics and independent evidence review |
| DECISION_SCHEMA / APPROVAL_SCHEMA / APPROVAL / GUARD | Separate simulated reviews bind to the exact payload; local sink and component allowlists | Authenticated actors, action/project scoping, expiry, privacy checks and actual approval policy |
| MEMO / ISSUE_PORT / ISSUE_DRAFT | Reproducible local evidence-to-issue path and retest reference | Integrate the real decision memo and draft port in dependency order; read-only repo at a pinned commit |
| AUDIT / EVALS / TEST_POC | Persisted decision references, regression checks and three matched cases | Auditable production events, complete broader app POC, and a human paired dry run |
| GITHUB_WRITE | Correctly not enabled | Optional sandbox adapter only after reviewer evidence and explicit permission. Linear/Jira remain deferred. |

Local SQLite is deliberately only a fixture sink, not a change to the pre-PRD's PostgreSQL direction. The specification's model-independent defaults and separation of evidence, interpretation and approved knowledge both remain in force.

**Next action:** hand the paired worksheet to a Product reviewer and an Engineering reviewer. If either path routes unsupported or unauthorised material, the result is a hard fail regardless of speed. No tracker should be connected to manufacture a timing result.
