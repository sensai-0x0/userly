---
id: PR-PROOF-001
date: "2026-12-05"
status: synthetic-local-proof-passed
project: product-researcher
---

# Proof results and the next experiment

## Observed in the local run
- **17 of 17** test cases passed in the Python standard-library runner.
- A supported fictional checkout finding, with two simulated approvals, created **one** SQLite issue. The retry returned the same issue ID. The four-call concurrent test likewise stored one record.
- The runnable demo blocked an unsupported observation and missing source without asking a question. An ambiguous target produced exactly one choice: order summary or payment review. No rejected case added an issue.
- The persisted issue kept source version and fingerprint, affected component, bounded acceptance criteria and a retest ID. Full machine output is included as `demo-result.json`.

This proves a narrow deterministic contract under controlled fixtures. It does **not** prove semantic truth verification, real consent or reviewer authentication, live connector deduplication, product-market fit, adoption, elapsed time saved, or improved checkout findability. The local evidence gate checks an exact fixture observation; it is not a general verifier of research conclusions. The input had no customer data and no network calls were made.

## Next: compare one real review workflow without sending to a real tracker
1. Prepare three pairs of comparable, fictional findings. Give each pair one matched manual path and one assisted path with the same evidence and definition of a valid issue. Include an unambiguous case, a decision-changing ambiguity, and a provenance failure. For provenance failure, the correct outcome is **no issue**.
2. Have a Product reviewer and Engineering reviewer perform the handoffs as dry runs. Alternate manual-first and assisted-first across pairs to reduce practice effects; record all pair-level outcomes, not only favourable ones. They should authorise the exact proposed issue separately. Do not post anything externally.
3. Record active review minutes, wall-clock time including waits (separately), clarification count, evidence reopening, correction passes, completeness of issue/retargeting and any unauthorised or duplicate issue. A final reviewer applies the same quality rubric blind to the arm where practical.
4. Suggested decision rule to agree **before** running: zero unsupported, unauthorised or duplicate writes; every accepted issue has traceable source and a test; the assisted path reduces active review time or rework in at least two of the three pairs without a quality regression. A small pilot guides the next build decision, not a general efficacy claim.

| Paired case | Manual: active time / corrections | Assisted: active time / corrections | Gate failures / decision |
|---|---|---|---|
| Clear target | Not run | Not run | Pending |
| Decision-changing ambiguity | Not run | Not run | Pending |
| Provenance defect | Not run | Not run | Pending; should block |

**Recommendation:** Run this paired dry run before choosing a tracker or building a dashboard. If the proof fails on effort, remove a handoff step or redesign the evidence brief; if it fails an evidence/authority gate, stop outbound work until the gate is fixed. If it passes, the next reversible step is a draft-only, confirmed sandbox adapter.
