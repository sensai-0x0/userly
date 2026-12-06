# TEST_EVAL_G04

Implement real pytest cases for POC usability using exact test node IDs in evals/catalog.json.

Dependencies: PROTOCOL, GATES, PHASE4, BROWSER, USABILITY, AXE, MANUAL_TEST, PROTOTYPE, MEMO, ISSUE_DRAFT, DECISION_SCHEMA, TEST_POC, REFRESH

Acceptance: each selected case executes its specified runtime scenario and verifies observable outcome; use no external writes/models or real participant data. Missing tests are not passes.

- `tests/evals/test_g04.py::test_g04_01`: Usability entry prerequisites (`evals/cases/g04/EV-G04-01.md`)
- `tests/evals/test_g04.py::test_g04_02`: Browser journey oracle (`evals/cases/g04/EV-G04-02.md`)
- `tests/evals/test_g04.py::test_g04_03`: Accessibility detection (`evals/cases/g04/EV-G04-03.md`)
- `tests/evals/test_g04.py::test_g04_04`: Manual and automated separation (`evals/cases/g04/EV-G04-04.md`)
- `tests/evals/test_g04.py::test_g04_05`: Decision to issue traceability (`evals/cases/g04/EV-G04-05.md`)
- `tests/evals/test_g04.py::test_g04_06`: End-to-end POC regression (`evals/cases/g04/EV-G04-06.md`)
