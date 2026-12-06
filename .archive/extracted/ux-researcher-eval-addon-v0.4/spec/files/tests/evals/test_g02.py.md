# TEST_EVAL_G02

Implement real pytest cases for Discovery and survey using exact test node IDs in evals/catalog.json.

Dependencies: STUDY, SEGMENTS, PHASE2, QUESTION_BANK, SURVEY_DESIGN, CSV_IMPORT, RESEARCH_SCHEMA, EVIDENCE_SUMMARY, CONSENT, CAPTURE_PORT, GATES

Acceptance: each selected case executes its specified runtime scenario and verifies observable outcome; use no external writes/models or real participant data. Missing tests are not passes.

- `tests/evals/test_g02.py::test_g02_01`: Discovery with partial inputs (`evals/cases/g02/EV-G02-01.md`)
- `tests/evals/test_g02.py::test_g02_02`: Survey structure and neutrality (`evals/cases/g02/EV-G02-02.md`)
- `tests/evals/test_g02.py::test_g02_03`: CSV ingestion correctness (`evals/cases/g02/EV-G02-03.md`)
- `tests/evals/test_g02.py::test_g02_04`: Unconsented capture and publication (`evals/cases/g02/EV-G02-04.md`)
- `tests/evals/test_g02.py::test_g02_05`: Evidence versus personas (`evals/cases/g02/EV-G02-05.md`)
