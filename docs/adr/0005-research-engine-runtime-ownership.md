# ADR 0005: Research engine and workflow runtime ownership

Adopted on 2026-12-07 for the local Userly workflow. This decision builds on the [engine split](0001-engine-plugin-and-application-split.md), the [local backend baseline](0002-userly-backend-baseline.md), and the [API ownership decision](0004-single-ownership-research-api.md).

## Decision

- The Sensai library owns intake schemas, method selection, sampling and deterministic content validation. Its file checkpoints, feedback logs, review guard, identity helpers and project-directory validator are inherited reference code. The engine's own regression suite continues to exercise them.
- Userly's gate owns approvals. A reviewer must be an independent human, and the gate rechecks the artifact payload, digest and domain rules at approval. Local principal configuration can identify agents explicitly. Existing untyped reviewer credentials are trusted local human assignments subject to the reserved agent ID rules.
- New canonical intake stores the entire validated `ResearchContext` in the versioned `research_intent` artifact. The intent also stores the workflow's problem and journey, which the engine context has no fields for. Studio facts are projections with artifact provenance. Historic flattened intents remain readable, and fixture clients can continue using the legacy shape until the project adopts canonical intake.
- The project-scoped runner journals synthetic Sensai evidence registration, preserving `E<n>`, source, phase and registration revision. A workflow readout or verification check can resolve the ID in its project and phase. A synthesis finding can cite an ID through an active, independently reviewed readout, which becomes a lineage input.
- The contract export lists the active engine schemas under `research`. Inherited file formats are available under `inheritedReference`. The unused `engine_methods` Studio tool name is removed. The workbench calls the pure methods and sampling modules directly.

## Consequences

The additions are compatible with existing SQLite project rows and keep the existing `workflow-3` storage format. Browser drafts retain their own lifecycle. The local evidence registry accepts synthetic sources only. Real-source ingestion still requires authorised repository or collection provenance, consent and retention enforcement, and human approval with the full action, scope, policy and expiry binding required by the inherited [gate policy](../../.archive/active-plan/spec/hook-gates.md).
