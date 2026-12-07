---
id: "EV-RF-21"
title: "State-aware accessible UI"
description: "Render four states and typed reasons, waiting vs running, keyboard navigation, focus, recovery, reduced-motion and meaningful announcements; axe plus separate manual review."
phase: "G04"
gate: "G04"
status: "specified"
delivery_scope: "poc"
required: true
lane: "engineering"
grader: "browser"
fixture_class: "synthetic_only"
spec_ids: ["RF-UI"]
related_spec_ids: ["WEB_BOOT", "GRAPH_PAGE", "GRAPH_VIEW"]
baseline_eval_ids: ["EV-G04-03"]
discover_when: ["rf-ui", "g04", "state-aware accessible ui"]
depends_on: ["RF-UI"]
expected: "Render four states and typed reasons, waiting vs running, keyboard navigation, focus, recovery, reduced-motion and meaningful announcements; axe plus separate manual review."
path: "refactor/evals/cases/EV-RF-21.md"
test_nodeid: null
---

# State-aware accessible UI

**Oracle:** Render four states and typed reasons, waiting vs running, keyboard navigation, focus, recovery, reduced-motion and meaningful announcements; axe plus separate manual review.

**Execution:** implement against the real application entry point using controlled synthetic fixtures. Reconcile grader/node ID with the existing runner. Preserve baseline regression EV-G04-03. Do not report PASS until actual test execution. No real participants or production calls.
