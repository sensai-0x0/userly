# SUPERVISOR.md — runtime advisory authority

**Status:** draft, pending refactor decision [RD-05](plans/refactor/DECISIONS.md). **There is no runtime Supervisor in the codebase today.** This file states the authority any future runtime Supervisor will have. It grants no authority itself. Runtime governance must be enforced in code (master prompt, "Documentation and rules"). Markdown is guidance only.

## What this file governs

The **runtime Supervisor** is a future capability of the deterministic orchestration graph (RF-06/RF-07). It gives advice when deterministic processing cannot choose a course of action.

This file does **not** govern:

| Concern | Governed by |
| --- | --- |
| Development-agent coordination (Claude Code, Codex, phase work) | [AGENTS.md](AGENTS.md), [CLAUDE.md](CLAUDE.md), [plans/refactor/](plans/refactor/README.md) |
| Human approval and escalation for research actions (external writes, survey publication, live instrumentation, rule promotion), and the human-only boundaries of G01–G05 | [.archive/active-plan/SUPERVISOR.md](.archive/active-plan/SUPERVISOR.md) and `server/gate.ts` |
| Metacognitive self-assessment (option B) | [ADR-004 Reflective Self](agents/metacogna/architecture/ADR-004-reflective-self.md) |

To avoid confusion with the runtime Supervisor, the approval file above is called the **approval gate**. The development coordinator is never the runtime Supervisor.

## Authority

1. **The Supervisor recommends. Deterministic policy authorises. Processing capabilities execute.** (Source: [agents/metacogna/SUPERVISOR.md](agents/metacogna/SUPERVISOR.md); master prompt §"Runtime architecture and authority".)
2. A Supervisor proposal is data. It is validated against its schema and bounds, then re-enters policy evaluation, which uses the same validated state, explicit observations and pinned policy version. It never becomes an authorised action directly.
3. The Supervisor cannot override gates (G01–G05 PASS/HOLD/BLOCK), consent, validation, security, tenant scope, data-preservation or approval requirements. It cannot mint approvals, change prompts, models, tools or permissions, or call vendor SDKs directly. Model access goes through the single intelligence port and the gateway (ADR 0006).
4. Calls are bounded. Repeated advice requests are capped. When no valid route remains, the run terminates or escalates to a human instead of looping.
5. It is invoked only when judgment is justified. Routine routing makes no model call.

## Conflicts this file resolves (pending owner confirmation)

- `agents/metacogna/architecture/03-graphs.md` (Request → Supervisor →|Authorisation| → Main Graph; "authorise or interrupt/reject") and `02-authority.md` describe a Supervisor that **authorises**. Where they disagree with this file, this file prevails, and those diagrams should be revised when RD-05 is decided.
- ADR 0003 rejects "multiple runtime agents" (`docs/adr/0003-execution-state-dimension.md:50`). A runtime Supervisor needs a superseding ADR before RF-07. Until then, no runtime Supervisor may be activated.

## Scoped SUPERVISOR files

| File | Kind | Relationship to this file |
| --- | --- | --- |
| `.archive/active-plan/SUPERVISOR.md` | Approval gate (development and research) | Separate concern; unchanged |
| `agents/ux-researcher/SUPERVISOR.md` | Older copy of the approval gate, without the G01–G05 paragraph | Not authoritative; the archive copy prevails |
| `agents/metacogna/SUPERVISOR.md` | Runtime advisory specification | The source of this file's authority model; kept as the detailed specification |
| `.archive/extracted/*/SUPERVISOR.md` (5) | Historical specification versions | Archive only |
