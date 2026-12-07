# Userly frontend LLM integration

## Scope
Contract-driven React/Vite frontend integration, not a new visual redesign or backend implementation. Preserve existing design decisions, navigation and domain contracts. Backend remains authoritative for execution, permissions and persistence. Canonical states: INACTIVE, ACTIVE, FINISHED, ERROR. Approval, queue and connection status are separate dimensions.

## Execution rules
Read repository governance and current design plans. Coordinate file ownership with the redesign workstream; use an isolated worktree. Do not modify backend contracts unilaterally. FE-00 can begin immediately; FE-01 requires published backend phase 02 contracts or explicitly provisional fixtures. FE-02–10 may proceed with validated mocks. FE-11 requires backend phase 12 and explicit authorisation. FE-12 follows live integration. Security, accessibility and tests apply from the first phase.

Each child task is initially unverified. Inspect → implement → test → evaluate → refine → promote validated knowledge. Record evidence, changed files, test commands, risks and decisions at every gate. Do not merge protected branches without approval.

[Implementation status, verification and rollout](implementation-status.md)

## Phase index
- [FE-00: Architecture reconciliation](phase-00.md)
- [FE-01: Contracts and mock services](phase-01.md)
- [FE-02: Intelligence state management](phase-02.md)
- [FE-03: AI-native Studio](phase-03.md)
- [FE-04: Conversation and input](phase-04.md)
- [FE-05: Streaming and execution](phase-05.md)
- [FE-06: Living artifacts](phase-06.md)
- [FE-07: Evidence and knowledge](phase-07.md)
- [FE-08: Execution controls and recovery](phase-08.md)
- [FE-09: Intelligence settings](phase-09.md)
- [FE-10: Motion and accessibility](phase-10.md)
- [FE-11: Live backend integration](phase-11.md)
- [FE-12: Evaluations and release](phase-12.md)
