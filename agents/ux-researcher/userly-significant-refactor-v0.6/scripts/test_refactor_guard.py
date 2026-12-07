import importlib.util
import tempfile
import unittest
from pathlib import Path

P = Path(__file__).resolve().parents[1] / '.claude/hooks/refactor_guard.py'
spec = importlib.util.spec_from_file_location('guard', P)
guard = importlib.util.module_from_spec(spec)
spec.loader.exec_module(guard)

class GuardTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name).resolve()
    def event(self, path, mode='PreToolUse', tool='Write'):
        return {'hook_event_name': mode, 'cwd': str(self.root), 'tool_name': tool, 'tool_input': {'notebook_path' if tool=='NotebookEdit' else 'file_path': str(path)}}
    def check(self,path,mode='PreToolUse',tool='Write'):
        return guard.check(self.event(path,mode,tool), self.root, mode)
    def test_normal_edit(self): self.assertIsNone(self.check('src/app.tsx'))
    def test_protected_oracle(self): self.assertEqual(self.check('evals/cases/a.md'),'RF_PROTECTED_PATH')
    def test_plugin(self): self.assertEqual(self.check('plugin/sensai-ux/src/a.ts'),'RF_PROTECTED_PATH')
    def test_governance(self): self.assertEqual(self.check('AGENTS.md'),'RF_PROTECTED_PATH')
    def test_secret(self): self.assertEqual(self.check('.env.local'),'RF_PROTECTED_PATH')
    def test_env_example(self): self.assertIsNone(self.check('.env.example'))
    def test_outside(self): self.assertEqual(self.check('/outside.txt'),'RF_OUTSIDE_WORKSPACE')
    def test_traversal(self): self.assertEqual(self.check('src/../../outside'),'RF_PATH_TRAVERSAL')
    def test_symlink(self):
        (self.root/'alias').symlink_to(self.root.parent, target_is_directory=True)
        self.assertEqual(self.check('alias/outside'),'RF_OUTSIDE_WORKSPACE')
    def test_internal_alias(self):
        (self.root/'real').mkdir(); (self.root/'alias').symlink_to(self.root/'real', target_is_directory=True)
        self.assertEqual(self.check('alias/file'),'RF_SYMLINK_PATH')
    def test_bad_payload(self): self.assertEqual(guard.check({},self.root,'PreToolUse'),'RF_INVALID_HOOK_EVENT')
    def test_missing_path(self):
        e=self.event('foo'); e['tool_input']={}
        self.assertEqual(guard.check(e,self.root,'PreToolUse'),'RF_INVALID_PATH')
    def test_unrelated_tool(self): self.assertIsNone(self.check('foo',tool='Read'))
    def test_notebook(self): self.assertEqual(self.check('plugin/example.ipynb',tool='NotebookEdit'),'RF_PROTECTED_PATH')
    def test_invalid_json(self):
        (self.root/'bad.json').write_text('{')
        self.assertEqual(self.check('bad.json','PostToolUse'),'RF_INVALID_JSON_REVIEW_EDIT')
    def test_valid_json(self):
        (self.root/'ok.json').write_text('{}')
        self.assertIsNone(self.check('ok.json','PostToolUse'))

if __name__=='__main__': unittest.main(verbosity=2)
