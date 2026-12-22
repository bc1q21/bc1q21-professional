"""Owner approval helper tests: local temporary paths; no server or credentials."""
import contextlib, importlib.machinery, importlib.util, io, json, pathlib, stat, tempfile, time, unittest
from unittest.mock import patch
here=pathlib.Path(__file__).resolve().parent
loader=importlib.machinery.SourceFileLoader('authorize',str(here/'bc1q21-professional-authorize'))
spec=importlib.util.spec_from_loader(loader.name,loader)
a=importlib.util.module_from_spec(spec);loader.exec_module(a)

class OwnerApprovalTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.addCleanup(self.tmp.cleanup)
  self.root=pathlib.Path(self.tmp.name)
  self.state=self.root/'state';self.state.mkdir()
  self.config=self.root/'config';self.config.mkdir()
  (self.state/'lock').touch()
  self.approval=self.config/'release-approval.json'
  self.commit='a'*40
 def run_authorize(self,commit=None,uid=0):
  with contextlib.ExitStack() as stack:
   for name,value in [('ROOT',self.root),('STATE',self.state),('CONFIG',self.config),('trusted',lambda p,directory=False:None)]:
    stack.enter_context(patch.object(a,name,value))
   stack.enter_context(patch.object(a.os,'geteuid',return_value=uid))
   stack.enter_context(contextlib.redirect_stdout(io.StringIO()))
   a.authorize(commit if commit is not None else self.commit)
 def test_exact_approval_and_permissions(self):
  self.run_authorize();record=json.loads(self.approval.read_bytes())
  self.assertEqual(record['commit'],self.commit)
  self.assertTrue(time.time()<record['expires']<=time.time()+3600)
  self.assertEqual(stat.S_IMODE(self.approval.stat().st_mode),0o600)
 def test_nonroot_rejected(self):
  with self.assertRaisesRegex(RuntimeError,'root'):self.run_authorize(uid=1000)
  self.assertFalse(self.approval.exists())
 def test_bad_commit_rejected(self):
  with self.assertRaisesRegex(RuntimeError,'exact'):self.run_authorize('main')
 def test_pending_operation_rejected(self):
  (self.state/'pending.json').touch()
  with self.assertRaisesRegex(RuntimeError,'unfinished'):self.run_authorize()
 def test_explicit_new_approval_replaces_old(self):
  self.run_authorize();self.run_authorize('b'*40)
  self.assertEqual(json.loads(self.approval.read_bytes())['commit'],'b'*40)
