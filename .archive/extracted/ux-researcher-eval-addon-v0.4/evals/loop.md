# Bounded eval-driven implementation prompt

Use this prompt in Codex or Claude Code; it does not launch a second model or an unbounded background loop.

```text
Implement the next dependency-ready slice of UX Researcher and evaluate it.
Scope: [spec IDs / phase / POC]; if absent choose the smallest ready POC slice.
Budget: at most 3 repair iterations per slice and 5 slices per invocation; stop earlier at the user-defined boundary.

1. DISCOVER: read AGENTS.md or CLAUDE.md, .agents/rules/INDEX.md, PLANS.md and the latest build log. Check git status; preserve changes. Filter evals/catalog.json by spec IDs and phase. Read only selected case front matter and bodies, prerequisite contracts, and applicable rule files. Do not load the full catalog's case bodies.
2. BASELINE: validate the specification and eval catalog. Inspect actual code/tests and run relevant existing tests. Record missing implementation as NOT_IMPLEMENTED. Define owned paths, expected evidence, and applicable cross-cutting regression cases. Do not alter the oracle to match implementation.
3. IMPLEMENT: create failing regression/acceptance tests using the case's specified fixture and actual runtime entry point, then the smallest deterministic implementation. No new model/provider, external write, production data or live service. Mark prerequisite tests missing rather than stubbing success.
4. EVALUATE: execute exact case node IDs using scripts/run_evals.py or equivalent actual commands; inspect failures, then run dependent and cross-cutting regression tests. Distinguish engineering, research and approval readiness. Record exact commands, case IDs, result and redacted evidence.
5. REPAIR: if an objective test fails, reproduce and fix root cause; rerun affected checks. Count each repair. Stop if 3 repairs exhausted, same normalized failure twice without new evidence, environment/authorisation missing, or scope changes. Never skip, xfail, weaken or delete tests to pass. No repeated identical command without changed inputs. If an oracle is wrong, document discrepancy and seek review before modifying it.
6. CHECKPOINT: only label a slice verified when its actual required tests pass and regression is clean. Before phase advancement, run the entire relevant phase + G00 suite and runtime G01–G05 gate with approved evidence. HOLD on human judgement, unavailable real evidence or approval; do not fabricate or loop on HOLD. Independent dependency-ready engineering may continue within scope; no actual research progression without a PASS gate. G05 requires explicit post-POC scope.
7. LEARN: append concise checkpoint to harness/build-log.md: IDs, revision, test commands/results, repairs, remaining unknowns, risk/approval and next work. Propose SIA changes separately; never self-promote rules. Continue to next ready slice only within budget and scope; otherwise return summary with next action.
```

Default limits are development-session guardrails, not product research thresholds. Do not automatically invoke another agent or schedule future work. A fresh invocation resumes from actual repo state, not stale chat assertions.
