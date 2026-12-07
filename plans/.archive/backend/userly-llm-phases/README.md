# Userly LLM — Backend-first delivery PRD

This is the authoritative PRD for Userly’s LLM integration. Repository governance and adopted ADRs govern implementation and release. The implementation uses TypeScript with the existing Node workflow server and Bun research API. Phase files record verification.

The frontend is undergoing independent design work. Phases 00–12 are backend-only; Phase 13 is deferred. Do not edit React components, styles, navigation, browser clients or dist during backend delivery. Existing shared modules under src/workflow may be changed only with explicit contract ownership and compatibility review; prefer additive changes. Publish fixtures and contracts without requiring frontend changes.

Preserve the original PRD requirements FR-01–14, four execution states, existing research methodology and governance. Anthropic and mock are the initial providers; additional providers and fallback remain optional after core validation. No new gateway package unless architecture reconciliation justifies it.

Task status changes require recorded evidence. Inspect, reuse, implement only missing work, test, evaluate, refine and promote validated knowledge. Record original requirement mapping, changed files, commands, evidence, decisions and blockers. Security, testing and observability begin at phase 00 and are verified throughout. Phase dependencies are gates, not permission to defer cross-cutting controls.

## Phase index

- [Phase 00: Architecture reconciliation](phase-00.md)
- [Phase 01: Domain data model](phase-01.md)
- [Phase 02: Contracts and schemas](phase-02.md)
- [Phase 03: Persistence and migrations](phase-03.md)
- [Phase 04: Configuration and secrets](phase-04.md)
- [Phase 05: Model gateway](phase-05.md)
- [Phase 06: Research intelligence](phase-06.md)
- [Phase 07: Execution orchestration](phase-07.md)
- [Phase 08: API and event streaming](phase-08.md)
- [Phase 09: Security and governance](phase-09.md)
- [Phase 10: Observability and operations](phase-10.md)
- [Phase 11: Testing and intelligence evaluations](phase-11.md)
- [Phase 12: Backend release and handover](phase-12.md)
- [Phase 13: Frontend integration (deferred)](phase-13.md)

Original PRD retained in `original-prd.md` for traceability. Its delivery order is superseded by this programme.
