# 17 — Reflective Self incremental coding-agent prompts

Run these as P5 subphases after foundational contracts, tracing and epistemic repository exist. Read ADR-004 and the repository audit first. Stop at each exit gate. Do not invent missing runtime capabilities or change unrelated code. The prompts describe work to perform, not work already implemented.

## P5a — Enforce authority
Implement Reflective Self as an explicit capability policy. Add independent service identities and deny-by-default protection on calibration/experiment dispatch, validation and release. MEA can observe authorised evidence, append provisional knowledge and publish recommendations only. Add tests RS-02–08 and RS-15–16. Demonstrate denial at side-effect boundaries even if a model or API caller bypasses normal routes. Deliver policy manifest, migration plan and test report. Stop if existing permissions cannot enforce separation.

## P5b — Implement introspection contracts
Implement typed records in 14 with versioned IDs, evidence refs, counterevidence, uncertainties, target release and expected prior versions. Build scoped repositories, provisional-only write APIs, independent validation decisions, and bounded retrieval. Preserve historical records and privacy obligations. Test RS-01, 09–12. Deliver schema compatibility and integration tests, no autonomous operational modifications.

## P5c — Implement conditional reflection graph
Build graph from 13; deterministic measurements, diagnostics selected by policy, `Send` with isolated worker state, explicit reducer and fan-in coverage, structured LLM judgment only when needed, bounded rounds and deterministic routing. Every controlled model invocation uses LangSmith adapter. Do not introduce a shared global conversation channel. Record a concise evidence-backed reflection, not hidden model reasoning. Test empty/parallel paths, retries, cancellation, resource bounds and RS-06, 14, 17, 18, 20. No calibration or experimentation side effects.

## P5d — Implement recommendation and independent calibration intake
Build advisory-only outbox messages and pending recommendation view, separate approval and grant issuance, independent runner adapter with frozen target/labels, and result consumption through a new authorised reflection. MEA cannot directly schedule a job. Implement deduplication, expiry, replay controls and evidence linkage. Test RS-02, 03, 05, 10, 13–15. Demonstrate correction of an erroneous self-assessment without changing the evaluator rubric or model.

## P6 extension — Integrate CIA
Audit previously approved experiment categories. Implement only separately authorised sandbox paths, pinned baselines and development/held-out separation. Do not grant MEA CIA access; do not approve own candidate. Link independent results back as evidence. Demonstrate single-change experiments, negative results, inconclusive handling, and RS-19. Production promotion is a separate approval; no code experimentation or auto-promotion unless explicitly approved.

## Exit evidence for all phases
List changed files, dependency versions, contracts and policy versions, test commands and actual output, trace/run IDs (synthetic only), known limitations, migrations, rollback and unresolved owner decisions. Do not claim completion if a critical negative test is skipped. Preserve edited inter-graph protocol and project-specific constraints.
