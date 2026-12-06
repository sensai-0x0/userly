"""Stdlib unit tests for the runner; not product evals."""
import json
import tempfile
import unittest
from pathlib import Path
from run_evals import classify_junit, classify_playwright, load_catalog, run_case

NODE='tests/evals/test_g01.py::test_g01_01'
class RunnerTests(unittest.TestCase):
    def test_catalog(self):
        cases = load_catalog()
        self.assertEqual(len([case for case in cases if case['phase'] != 'WORKSPACE']), 45)
        self.assertEqual(len([case for case in cases if case['phase'] == 'WORKSPACE']), 10)
    def check_xml(self, inner, code=0, name='test_g01_01', cls='tests.evals.test_g01'):
        with tempfile.TemporaryDirectory() as d:
            p=Path(d)/'report.xml'
            p.write_text(f'<testsuites><testsuite><testcase name="{name}" classname="{cls}">{inner}</testcase></testsuite></testsuites>')
            return classify_junit(p,code,NODE)
    def test_pass(self): self.assertEqual(self.check_xml(''),'PASS')
    def test_skip(self): self.assertEqual(self.check_xml('<skipped/>'),'NOT_RUN')
    def test_xfail(self): self.assertEqual(self.check_xml('<skipped type="pytest.xfail"/>'),'NOT_RUN')
    def test_failure(self): self.assertEqual(self.check_xml('<failure/>',1),'FAIL')
    def test_missing(self): self.assertEqual(self.check_xml('',5),'NOT_IMPLEMENTED')
    def test_wrong_node(self): self.assertEqual(self.check_xml('',name='other'),'ERROR')
    def test_wrong_class(self): self.assertEqual(self.check_xml('',cls='other'),'ERROR')
    def test_missing_report(self): self.assertEqual(classify_junit('/nonexistent',0,NODE),'ERROR')
    def test_human_hold(self): self.assertEqual(run_case({'grader':'human'}),'HOLD_REVIEW')
    def test_harness_not_run(self): self.assertEqual(run_case({'grader':'harness'}),'NOT_RUN')
    def test_missing_runtime(self):
        with tempfile.TemporaryDirectory() as d:
            self.assertEqual(run_case({'grader':'pytest','test_nodeid':NODE},Path(d)),'NOT_IMPLEMENTED')

    def browser_outcome(self, statuses, code=0, title='test_workspace_01', expected='passed'):
        test = {'expectedStatus': expected, 'results': [{'status': status} for status in statuses]}
        spec = {'title': title, 'file': 'workspace.spec.ts', 'tests': [test]}
        report = {'errors': [], 'suites': [{'specs': [spec]}]}
        return classify_playwright(json.dumps(report), code, 'test_workspace_01')

    def test_browser_requires_exact_execution(self):
        self.assertEqual(self.browser_outcome(['passed']), 'PASS')
        self.assertEqual(self.browser_outcome([]), 'ERROR')
        self.assertEqual(self.browser_outcome(['passed'], title='another_case'), 'ERROR')
        self.assertEqual(self.browser_outcome(['passed'], code=1), 'ERROR')

    def test_browser_records_nonpass_outcomes(self):
        self.assertEqual(self.browser_outcome(['failed'], code=1), 'FAIL')
        self.assertEqual(self.browser_outcome(['timedOut'], code=1), 'TIMEOUT')
        self.assertEqual(self.browser_outcome([], expected='skipped'), 'NOT_RUN')
        self.assertEqual(self.browser_outcome(['failed', 'passed']), 'ERROR')
        self.assertEqual(classify_playwright('non-report output', 0, 'test_workspace_01'), 'ERROR')

if __name__=='__main__': unittest.main()
