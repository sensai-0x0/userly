"""Stdlib unit tests for the runner; not product evals."""
import tempfile
import unittest
from pathlib import Path
from run_evals import classify_junit, load_catalog, run_case

NODE='tests/evals/test_g01.py::test_g01_01'
class RunnerTests(unittest.TestCase):
    def test_catalog(self):
        self.assertEqual(len(load_catalog()),45)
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

if __name__=='__main__': unittest.main()
