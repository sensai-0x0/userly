---
id: "RF-COMPARISON"
status: "proposed"
discover_when: ["refactor", "architecture", "migration", "state", "LLM"]
source_baseline: ["v0.4 complete specification", "v0.5 INTEGRATION-STATE", "separation-kit foundation"]
---

# Specification reconciliation

Inspected source files: `spec/manifest.json` (270 entries), `evals/catalog.json` (45 cases), `spec/hook-gates.md`, `spec/open-decisions.md`, `AGENTS.md`, `CLAUDE.md`, `evals/loop.md` from the v0.4 complete ZIP; `plans/INTEGRATION-STATE.md` (v0.5, §§1–7); separation-kit `overlay/backend/models.py` (21 Pydantic models), `overlay/backend/projection.py` and exported contracts. Compared with the preceding six-stage/four-state interface proposal. These establish requirements and a proposed foundation, not proof of the current application implementation.

| Existing specification | New advice | Refactor decision |
|---|---|---|
| G01–G05, action-level PASS/HOLD/BLOCK; `GATES`, `GATE_POLICY` | Six user-facing stages | Retain gates unchanged; map views to gates, with ideation onboarding and two G04 views. No global linear research phase. |
| v0.5 §3.1 project lifecycle NEW/INITIALISING/ACTIVE/ARCHIVED and independent phase projections | Four states | Add documentation-stage instance execution projection. Keep project state, research readiness, technical run status, approval and integration health independent. |
| `RUN_SCHEMA`, `RUNNER`; foundation `Run.status` queued/running/succeeded/failed/cancelled | ACTIVE/FINISHED/ERROR | Retain technical run status. Stage state changes via validated events and atomic checkpoint promotion, not string renames or LLM status output. |
| `MODEL_PORT` optional; D06 disabled by default | Stage-specific LLM behaviour | Expand MODEL_PORT with profile registry, structured outputs, context and budget. Configured model mode is first-class; deterministic template/manual path remains model-independent. Never advertise template output as AI. |
| `TEMPLATES`, `ARTIFACT_SCHEMA`, `ARTIFACT_INDEX` | Editable generated documents | Introduce section identity, draft patches, versioned document schema and explicit validation scope. Preserve existing artifact IDs and lineage. |
| `GRAPH`, `STALE`, `REFRESH`, `EVIDENCE` | Upstream backfill | Make revision impact bidirectional through dependency traversal (not unrestricted cyclic generation). Stale only affected sections/stages; supersede rather than overwrite; review conflicts. |
| `APP_API`, `GRAPH_API`; v0.5 §5 `/state`, `/runs`, `/gates/evaluate`, `/artifacts`, `/events` | Stage/run/section endpoints | Extend existing dispatcher and artifact endpoints; no competing API or gate policy. Client reads projections, owns local edit buffers only. |
| `DB`, `STORE`, `APPROVAL`, `CONSENT`, `GUARD`, `REDACT` | Persistence, recovery, user control | Extend existing persistence and transaction boundaries. Preserve access, consent, withdrawal, retention and human-only approval. No raw participant data in models or traces. |
| `GRAPH_VIEW`, `GRAPH_PAGE`, `WEB_BOOT`; v0.5 overview/research/graph/integrations/decisions | Artifact-first UI | Significant layout and data-flow refactor; keep graph, integrations and decisions accessible. Preserve working routes or redirect; remove old duplicated flows after parity. |
| `PHASE1`–`PHASE5`, `TEST_POC`, `TEST_LIVE` | Finish docs from idea to deployment | Separate document FINISHED from actual research POC/live completion. Deployment readiness plan is allowed before G05 execution. No automatic production actions. |
| `LANGSMITH`, `LANGGRAPH` optional; `SIA`, `PROMOTE` | Model calls, adaptive behaviour | Use existing runner first; add provider-neutral tracing, optional redacted LangSmith when configured and permitted. Behaviour evolution is versioned and human-approved, not autonomous policy mutation. |
| `HOOK_ADAPTER`, `HOOK_SETTINGS`, `TEST_HOOKS` | Protect significant refactor | Keep runtime gate and existing two-hook research policy. Add separate development guard with scoped direct-write protection and advisory JSON validation. No unconditional Stop loop. |
| v0.4 45 cases; v0.5 §7 proposed additional UI cases | Stateful AI evaluations | Preserve all baseline cases; reconcile new refactor cases with existing overlapping cases. Require integrated and migration checks; mock pass is not live provider verification. |

## Decisions requiring explicit reconciliation

- D06: a model is necessary for actual AI generation, not for app startup, template drafting, state, tests or research gates. Default disabled until configured/opted in. Do not require a particular provider; evaluate existing provider first. Local metadata traces always; external traces require explicit configuration and redaction.
- D04/D08: choose existing validated types, backend framework and UI stack. Target paths below are logical; do not introduce a second backend if one exists. Generate cross-language contracts from one canonical schema source.
- D02/D10: no invented research thresholds, approval roles or retention periods. Fail closed for real data and external effects, while allowing safe drafting.
- `FINISHED` means required documentation for a specific stage instance and input revision passed its documentation contract. It does not mean a research phase, product or engineering milestone passed. Stale documents remain available in history.

## Sources

Original pre-PRD §§3–8; v0.4 `spec/manifest.json`, `spec/hook-gates.md`, `spec/open-decisions.md`, `evals/catalog.json`, `evals/loop.md`; v0.5 `plans/INTEGRATION-STATE.md` §§2–7; separation kit `backend/models.py` and `contracts/schemas`. Source versions are preserved, not superseded wholesale. The current checkout may diverge; reconcile before implementation.
