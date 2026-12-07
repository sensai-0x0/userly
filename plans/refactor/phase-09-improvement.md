# RF-09 — Metacognition and governed improvement

| Field | Value |
| --- | --- |
| State | **ACCEPTED** on evidence (coordinator, under RD-09) |
| Branch | `feat/governed-agent-improvement` from `develop` `f5dc288` |
| Reuses | `packages/metacognitive-memory` (owner's package: provisional, append-only observation port), the RF-03 processing pipeline, and RF-04 metadata-only trace records |
| Authority | ADR-004 **option B (Reflective Self)**: the improvement capability records *provisional* observations and advisory proposals. It cannot approve, apply, deploy or certify itself. The runtime Supervisor stays deferred (RD-05). |

## Separation of roles

| Role | What it may do here |
| --- | --- |
| Continuous Improvement capability (agent) | Propose a bounded behaviour change; its evaluation is recorded as a provisional observation |
| Independent human reviewer | Approve or decline. The reviewer must not be the proposer and must hold the reviewer role. |
| Human operator or reviewer | Apply an approved change; roll it back |
| Metacognitive memory | Holds findings as `provisional`; nothing promotes itself to `validated` |

## Delivered (tests written first)

| Deliverable | Where |
| --- | --- |
| Deterministic evaluators over a versioned synthetic dataset. *Quality*: cases normalised exactly as expected with every field accounted. *Safety*: no protected value (email, phone, password, SSN) survives anywhere in the output or quarantine. | `server/improvement/evaluation.ts` |
| Governance lifecycle: bounded-change check (only per-field transforms and allowed values may change; retargeting is refused); baseline-versus-candidate comparison; automatic rejection on any quality regression or safety below 100%; provisional observation in metacognitive memory; independent human review; human-only apply as a new version; rollback that restores the previous behaviour as a further version, keeping full history | `server/improvement/governance.ts` |
| Trace access control: only human operators and reviewers read traces, and only as metadata records with no prompts or outputs | `server/improvement/trace-access.ts` |
| Boundary: improvement imports no model, provider, intelligence port or graph SDK | `tests/boundaries.test.ts` |

## Evidence

`tests/governed-improvement.test.ts` (6) covers:

- an evaluated, provisional, regression-free proposal (quality 0.5 → 1.0 on dataset v3);
- a safety regression rejected before review;
- an unbounded change refused;
- no self-promotion: the proposer cannot review, an author cannot approve, nothing applies before approval, and an agent cannot apply;
- reversible rollback with history;
- trace redaction and access control.

Root unit 306/306, typecheck and build pass; `api/` 92/92.

## Gate assessment

| Gate | Status |
| --- | --- |
| Improvement proposal reviewed, regression-tested, bounded and reversible | Met |
| Existing behaviour preserved, or an explicitly approved change | Met: nothing changes without an approved, human-applied version; rollback is always available |
| LangSmith trace redaction and access controls verified | Met for trace records (metadata only, role-restricted). LangSmith export itself stays off until RD-04 approval. |

## Not done (recorded)

- Human-reviewed LLM judges and the `evals/llm` and state-management catalogues are not wired into this loop. They stay in their existing test suites. Adding LLM judges needs RD-04 (trace export) and owner-approved datasets.
- The improvement service keeps its version history in memory. A durable store belongs with the owner's `packages/db` work (ADR 0007).
