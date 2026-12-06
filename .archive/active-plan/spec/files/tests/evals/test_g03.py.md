# TEST_EVAL_G03

Implement real pytest cases for PMF exploration using exact test node IDs in evals/catalog.json.

Dependencies: ROUTER, PHASE3, HYPOTHESES, EXPERIMENT, PMF_SIGNALS, EVIDENCE_SUMMARY, SCOPE

Acceptance: each selected case executes its specified runtime scenario and verifies observable outcome; use no external writes/models or real participant data. Missing tests are not passes.

- `tests/evals/test_g03.py::test_g03_01`: Parallel discovery and PMF (`evals/cases/g03/EV-G03-01.md`)
- `tests/evals/test_g03.py::test_g03_02`: Falsifiable experiment (`evals/cases/g03/EV-G03-02.md`)
- `tests/evals/test_g03.py::test_g03_03`: Correct signal calculation (`evals/cases/g03/EV-G03-03.md`)
- `tests/evals/test_g03.py::test_g03_04`: Weak or contradictory evidence (`evals/cases/g03/EV-G03-04.md`)
- `tests/evals/test_g03.py::test_g03_05`: Evidence-linked POC scope (`evals/cases/g03/EV-G03-05.md`)
