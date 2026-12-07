# 00 · Architecture index and interaction map

```mermaid
flowchart TD
 U[User request] --> S[Supervisor: authority]
 S --> M[Main StateGraph: deterministic scheduling]
 M --> W[Selected specialist StateGraphs]
 W --> M
 M --> P[Product artifact and event ledger]
 P --> D[Change propagation]
 D -->|Revision proposal| S
 S --> T[Trace and measurement pipeline]
 M --> T
 W --> T
 T --> L[LangSmith]
 T --> E[MEA: authorised evaluation]
 E --> K[Provisional epistemic and self-model memory]
 E --> A[Independent experiment authority gate]
 A -->|Approved| C[CIA: isolated experiments]
 C --> V[Independent evaluator]
 V --> G[Governance and release service]
 G -->|Approved version| M
 V -->|Calibration evidence| K
 E --> L
 C --> L
 V --> L
```

| Boundary | Contract | Source specification |
|---|---|---|
| Supervisor → main | ExecutionAuthorisation | 02, 03; implementation/18 |
| Main → specialists | WorkflowInput, WorkflowOutcome | 03, 04; implementation/18 |
| Product events → revision | ProductEvent, ChangeRequest | 04; implementation/19 |
| Telemetry → MEA | EvaluationRequest, EvaluationResult | 08, 09, 13 |
| MEA → memory | ReflectionRecord, Claim, SelfModelRevision | 05, 06, 14 |
| MEA → authority → CIA | ImprovementProposal, ExperimentAuthorisation | 07, 15; implementation/20 |
| CIA → governance | ExperimentResult, PromotionProposal | 07, 15, 16; implementation/20 |

Product knowledge and metacognitive knowledge remain isolated. Configuration is separately released. See handoff/DECISIONS.md for what is accepted versus proposed. Diagram arrows describe interfaces, not unconditional execution edges. No production graph invokes every specialist, and the MEA cannot initiate experiments itself.
