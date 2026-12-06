# Execution plans

The canonical DAG is `spec/manifest.json` / `spec/dependency-graph.json`; `spec/build-order.md` is its implementation-wave view. The phase sequence in `spec/phase-map.md` is research readiness, not a serial engineering schedule. G02 and G03 may overlap G01. G05 is post-POC.

For a multi-file slice, write a concise plan in `harness/build-log.md` before coding (or use the active task plan and persist its result). Include objective, scope/IDs, prerequisite implementation evidence, target paths/owners, tests, risks/approval and exit criteria. Do not copy the full DAG. Select dependencies by actual implementation plus relevant passing tests; governance entries already exist, but runtime entries are initially specifications. Do not treat planned work as completed.

For each slice: inspect → select dependency-ready work → implement contracts/tests → verify → record evidence → identify next slice. If parallel, one owner per file and serial integration at shared contracts. Use local fixtures until an authorised real project is available. No mandatory approval for reversible local coding. Escalate only `SUPERVISOR.md` boundaries.

If work stalls, record exact blocker, safe fallback and next action; do not repeat the same failed gate without changed inputs. For changed goals, commits or evidence, use `REFRESH`/`STALE` and re-evaluate affected checkpoints. Keep the original evidence history.

## Eval-driven workflow (v0.4)
Use `evals/README.md` for discovery and `evals/loop.md` for the bounded repair prompt. Run `python scripts/run_evals.py --validate` before implementation; run selected case tests and record actual outcomes. Load `.agents/rules/INDEX.md`. No runtime tests are implemented by the evaluation catalog alone.
