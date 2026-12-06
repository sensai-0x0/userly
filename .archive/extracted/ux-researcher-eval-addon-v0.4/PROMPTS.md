# Codex workflow entry points

Use natural-language requests or the repository-local `$skill` names below. These are Codex skills, not Claude slash commands. They operate on the same policy and dependencies; none authorises external effects.

| Skill | Request |
|---|---|
| `$ux-plan` | Find the next dependency-ready POC slice; list relevant IDs and blockers. |
| `$ux-build-poc` | Implement the next locally authorised slice with tests; record observed results. |
| `$ux-snapshot` | Produce or implement G01 pinned snapshot; keep unknowns visible. |
| `$ux-discovery` | Draft or execute approved G02 study; separate real evidence and hypotheses. |
| `$ux-pmf` | Draft/test G03 hypotheses; do not claim PMF from opinion alone. |
| `$ux-usability` | Implement/run G04 flow and accessibility research within approved protocol. |
| `$ux-refresh` | Reconcile graph changes; preserve history and invalidate affected checkpoints only. |
| `$ux-live` | Plan G05; execute only with approved post-POC instrumentation and privacy controls. |
| `$ux-validate` | Validate specifications, tests, gate denial and provenance; report what was not run. |
| `$ux-learn` | Review redacted SIA outcomes and propose, not silently promote, changes. |

First session prompt: “Use $ux-plan. Validate the specification, inspect the working tree, identify the smallest dependency-ready POC slice and its tests. Do not implement until I request the build.”

## Eval-driven workflow (v0.4)
Use `evals/README.md` for discovery and `evals/loop.md` for the bounded repair prompt. Run `python scripts/run_evals.py --validate` before implementation; run selected case tests and record actual outcomes. Load `.agents/rules/INDEX.md`. No runtime tests are implemented by the evaluation catalog alone.
