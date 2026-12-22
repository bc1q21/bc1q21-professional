"""Focused unprivileged filesystem tests; GitHub, root identity and HTTP mocked.
Run: python3 -B -m unittest discover -s infrastructure/deployment -p 'test_*.py' -v
No SSH, nginx, production paths, credentials or external network are used.
"""
import contextlib,time,hashlib,importlib.machinery,importlib.util,io,json,os,pathlib,shutil,stat,tempfile,unittest
from unittest.mock import patch
P=pathlib.Path(__file__).resolve().parent
loader=importlib.machinery.SourceFileLoader('professional_static_deploy',str(P/'bc1q21-professional-deploy'))
spec=importlib.util.spec_from_loader(loader.name,loader);d=importlib.util.module_from_spec(spec);loader.exec_module(d)
def gitid(kind,data):return hashlib.sha1(kind.encode()+b' '+str(len(data)).encode()+b'\0'+data).hexdigest()
class DeploymentRegressions(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory(prefix='professional-synthetic-regression-');self.root=pathlib.Path(self.tmp.name);self.uid=os.getuid()
  self.releases=self.root/'releases';self.releases.mkdir();self.state=self.root/'.deployment';self.state.mkdir();self.config=self.root/'config';self.config.mkdir()
  self.old=self.releases/'legacy/site/Professional';self.old.mkdir(parents=True);(self.old/'creator.html').write_bytes(b'original synthetic site')
  (self.root/'current').symlink_to(self.old)
  self.payload=b'<html>synthetic approved release</html>';self.blob=gitid('blob',self.payload)
  leaf=b'100644 creator.html\0'+bytes.fromhex(self.blob);leafid=gitid('tree',leaf)
  policy={'schema':2,'repository':'bc1q21/bc1q21-professional','max_bytes':1048576,'entries':[{'path':'Professional/creator.html','destinations':['site/Professional/creator.html'],'git_mode':'100644','role':'runtime'}]}
  self.policy_bytes=json.dumps(policy).encode();policyid=gitid('blob',self.policy_bytes)
  ptree=b'100644 professional-static-allowlist.json\0'+bytes.fromhex(policyid);ptreeid=gitid('tree',ptree)
  itree=b'40000 deployment\0'+bytes.fromhex(ptreeid);itreeid=gitid('tree',itree)
  tree=b'40000 Professional\0'+bytes.fromhex(leafid)+b'40000 infrastructure\0'+bytes.fromhex(itreeid);self.tree=gitid('tree',tree)
  commit=('tree '+self.tree+'\nauthor Synthetic <test@example.invalid> 1 +0000\ncommitter Synthetic <test@example.invalid> 1 +0000\n\nSynthetic test only\n').encode();self.commit=gitid('commit',commit)
  self.objects={self.blob:self.payload,leafid:leaf,self.tree:tree,self.commit:commit,policyid:self.policy_bytes,ptreeid:ptree,itreeid:itree}
  self.release=self.releases/('git-'+self.commit);self.new=self.release/'site/Professional'
  (self.config/'professional-static-allowlist.json').write_bytes(self.policy_bytes);self.health_calls=[]
  (self.config/'access-mode.json').write_text('{"schema":1,"mode":"protected"}');(self.config/'access-mode.json').chmod(0o600)
  self.approval=self.config/'release-approval.json'
 def approve(self,commit=None,expires=None):
  self.approval.write_text(json.dumps({'commit':commit or self.commit,'expires':expires if expires is not None else int(time.time())+3600}));self.approval.chmod(0o600)
 def tearDown(self):
  for base,dirs,files in os.walk(self.root):os.chmod(base,0o700)
  self.tmp.cleanup()
 def fixture_trusted(self,p,directory=False):
  # Root ownership/ancestor policy intentionally mocked for UID1000 temp fixture.
  p=pathlib.Path(p);self.assertFalse(p.is_symlink())
  self.assertTrue(p.is_dir() if directory else p.is_file())
  if p.is_file():self.assertEqual(p.stat().st_nlink,1)
  return p
 def git(self,*args,**kwargs):
  if args[0]=='fetch' or args[0]=='merge-base':return b''
  if args[0]=='rev-parse':return self.commit.encode()+b'\n'
  if args[0]=='cat-file':return self.objects[args[2]]
  self.fail('Unexpected Git operation')
 def health(self,path,expected,mode):
  self.health_calls.append(path)
  self.assertEqual((self.root/'current').resolve(),path)
  if path==self.new:self.assertEqual((path/'creator.html').read_bytes(),self.payload)
 def run_deploy(self,health=None,syncdir=None,switch=None,approval=True,head=None,api=None):
  if approval:self.approve()
  fds=[];flock=d.fcntl.flock
  def capture(fd,flags):fds.append(fd);return flock(fd,flags)
  old_umask=os.umask(0o027)
  try:
   with contextlib.ExitStack() as stack:
    for name,value in [('ROOT',self.root),('STATE',self.state),('CONFIG',self.config),('trusted',self.fixture_trusted),('git',self.git),('public_api',api or (lambda path:{'commit':{'sha':head or self.commit}})),('health',health or self.health)]:stack.enter_context(patch.object(d,name,value))
    stack.enter_context(patch.object(d.os,'geteuid',return_value=0));stack.enter_context(patch.object(d.fcntl,'flock',side_effect=capture));stack.enter_context(contextlib.redirect_stdout(io.StringIO()));stack.enter_context(contextlib.redirect_stderr(io.StringIO()))
    if syncdir:stack.enter_context(patch.object(d,'syncdir',side_effect=syncdir))
    if switch:stack.enter_context(patch.object(d,'switch',side_effect=switch))
    return d.main(self.commit)
  finally:
   os.umask(old_umask)
   # CLI process exit closes its lock. Tests model separate invocations here.
   for fd in fds:os.close(fd)
 def fail_first_candidate(self,path,expected,mode):
  self.health(path,expected,mode)
  if path==self.new:raise RuntimeError('synthetic temporary HTTP failure')
 def prepare_failed_release(self):
  with self.assertRaisesRegex(RuntimeError,'synthetic temporary HTTP failure'):self.run_deploy(health=self.fail_first_candidate)
  self.assertEqual((self.root/'current').resolve(),self.old);self.assertFalse((self.state/'pending.json').exists())
 def test_missing_owner_approval_rejected(self):
  with self.assertRaises((AssertionError,FileNotFoundError)):self.run_deploy(approval=False)
  self.assertEqual((self.root/'current').resolve(),self.old);self.assertFalse(self.release.exists())
 def test_wrong_owner_approval_rejected(self):
  self.approve('a'*40)
  with self.assertRaisesRegex(RuntimeError,'does not match'):self.run_deploy(approval=False)
  self.assertEqual((self.root/'current').resolve(),self.old)
 def test_expired_approval_rejected(self):
  self.approve(expires=int(time.time())-1)
  with self.assertRaisesRegex(RuntimeError,'expired'):self.run_deploy(approval=False)
 def test_insecure_approval_mode_rejected(self):
  self.approve();self.approval.chmod(0o644)
  with self.assertRaisesRegex(RuntimeError,'permissions'):self.run_deploy(approval=False)
 def test_approval_single_use(self):
  self.run_deploy();self.assertFalse(self.approval.exists())
  with self.assertRaises((AssertionError,FileNotFoundError)):self.run_deploy(approval=False)
 def test_stale_main_rejected(self):
  with self.assertRaisesRegex(RuntimeError,'current public main'):self.run_deploy(head='a'*40)
  self.assertTrue(self.approval.exists());self.assertFalse(self.release.exists())
 def test_main_advances_during_staging(self):
  heads=iter([self.commit,'a'*40])
  with self.assertRaisesRegex(RuntimeError,'current public main'):self.run_deploy(api=lambda path:{'commit':{'sha':next(heads)}})
  self.assertEqual((self.root/'current').resolve(),self.old)
 def test_server_policy_drift_rejected(self):
  path=self.config/'professional-static-allowlist.json';path.write_bytes(self.policy_bytes+b'\n')
  with self.assertRaisesRegex(RuntimeError,'differs from server policy'):self.run_deploy()
  self.assertTrue(self.approval.exists());self.assertFalse(self.release.exists())
 def test_public_asset_is_0444_under_production_umask(self):
  self.run_deploy();self.assertEqual(stat.S_IMODE((self.new/'creator.html').stat().st_mode),0o444)
  for directory in [self.release,self.release/'site',self.new]:self.assertEqual(stat.S_IMODE(directory.stat().st_mode),0o555)
 def test_private_records_remain_0600(self):
  self.run_deploy();self.assertEqual(stat.S_IMODE((self.state/(self.commit+'.json')).stat().st_mode),0o600)
 def test_fsync_failure_after_replace_restores_old_pointer(self):
  original=d.syncdir;failed=[]
  def fail_after_switch(path):
   if path==self.root and (self.root/'current').resolve()==self.new and not failed:failed.append(True);raise OSError('synthetic post-replace fsync failure')
   return original(path)
  with self.assertRaisesRegex(OSError,'post-replace'):self.run_deploy(syncdir=fail_after_switch)
  self.assertEqual((self.root/'current').resolve(),self.old);self.assertIn(self.old,self.health_calls);self.assertFalse((self.state/'pending.json').exists())
 def test_pre_replace_failure_also_preserves_old_site(self):
  original=d.switch
  def fail_before(path):
   if path==self.new:raise OSError('synthetic pre-replace failure')
   return original(path)
  with self.assertRaisesRegex(OSError,'pre-replace'):self.run_deploy(switch=fail_before)
  self.assertEqual((self.root/'current').resolve(),self.old);self.assertFalse((self.state/'pending.json').exists())
 def test_restoration_failure_retains_pending_record(self):
  original=d.syncdir
  def always_fail_root(path):
   if path==self.root:raise OSError('synthetic pointer fsync failure')
   return original(path)
  with self.assertRaises(OSError):self.run_deploy(syncdir=always_fail_root)
  self.assertTrue((self.state/'pending.json').exists());self.assertEqual((self.root/'current').resolve(),self.old)
 def test_same_commit_retry_reuses_without_overwrite(self):
  self.prepare_failed_release();asset=self.new/'creator.html';before=asset.stat();manifest=(self.state/(self.commit+'.json')).read_bytes()
  self.run_deploy();after=asset.stat();self.assertEqual((before.st_ino,before.st_mtime_ns),(after.st_ino,after.st_mtime_ns));self.assertEqual((self.state/(self.commit+'.json')).read_bytes(),manifest);self.assertEqual((self.root/'current').resolve(),self.new)
 def test_changed_reusable_release_is_rejected(self):
  self.prepare_failed_release();asset=self.new/'creator.html';asset.chmod(0o644);asset.write_bytes(b'tampered');asset.chmod(0o444)
  with self.assertRaisesRegex(RuntimeError,'content mismatch'):self.run_deploy()
  self.assertEqual((self.root/'current').resolve(),self.old)
 def test_reusable_release_permissions_are_verified(self):
  self.prepare_failed_release();(self.new/'creator.html').chmod(0o440)
  with self.assertRaisesRegex(RuntimeError,'permission mismatch'):self.run_deploy()
  self.assertEqual((self.root/'current').resolve(),self.old)
 def test_reusable_manifest_is_verified(self):
  self.prepare_failed_release();record=self.state/(self.commit+'.json');m=json.loads(record.read_text());m['policy_sha256']='0'*64;record.write_text(json.dumps(m))
  with self.assertRaisesRegex(RuntimeError,'manifest mismatch'):self.run_deploy()
  self.assertEqual((self.root/'current').resolve(),self.old)
 def test_release_symlink_cannot_be_reused(self):
  self.release.symlink_to(self.old)
  with self.assertRaises(AssertionError):self.run_deploy()
  self.assertEqual((self.root/'current').resolve(),self.old)

class AccessModeTests(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.config=pathlib.Path(self.tmp.name)
  self.policy=self.config/'access-mode.json';self.write_mode('public')
  self.payload=b'approved synthetic HTML';self.expected={'site/Professional/index.html':{'bytes':len(self.payload),'sha256':d.sha(self.payload)}}
  self.headers={'Content-Type':'text/html','X-Content-Type-Options':'nosniff','X-Frame-Options':'SAMEORIGIN'}
  self.requests=[]
 def tearDown(self):self.tmp.cleanup()
 def write_mode(self,mode):
  self.policy.write_text(json.dumps({'schema':1,'mode':mode}));self.policy.chmod(0o600)
 def trusted(self,p,directory=False):
  p=pathlib.Path(p)
  if p.is_symlink():raise RuntimeError('unsafe path')
  return p
 def run_health(self,responses,mode='public'):
  test=self
  class Response:
   def __init__(self,status,headers,body):self.status=status;self.headers=headers;self.body=body
   def __enter__(self):return self
   def __exit__(self,*args):pass
   def read(self,limit):return self.body[:limit]
  class Opener:
   def open(self,req,timeout):
    test.requests.append(req);item=responses.pop(0)
    if isinstance(item,Exception):raise item
    return Response(*item)
  with patch.object(d,'CONFIG',self.config),patch.object(d,'trusted',self.trusted),patch.object(d.urllib.request,'build_opener',return_value=Opener()):d.health(None,self.expected,mode)
 def test_public_exact_asset_without_credentials(self):
  self.run_health([(200,self.headers,self.payload)])
  self.assertFalse((self.config/'health.json').exists());self.assertFalse(self.requests[0].has_header('Authorization'))
 def test_protected_requires_challenge_and_authenticated_asset(self):
  self.write_mode('protected');p=self.config/'health.json';p.write_text('{"username":"synthetic","password":"not-a-real-secret"}');p.chmod(0o600)
  self.run_health([(401,{'WWW-Authenticate':'Basic realm="synthetic"'},b''),(200,self.headers,self.payload)],'protected')
  self.assertFalse(self.requests[0].has_header('Authorization'));self.assertTrue(self.requests[1].has_header('Authorization'))
 def test_public_rejects_bad_status_bytes_and_headers(self):
  cases=[(401,self.headers,self.payload),(302,self.headers,self.payload),(200,self.headers,b'incorrect'),(200,self.headers,self.payload+b'x')]
  for key,value in [('Content-Type','text/plain'),('X-Content-Type-Options',''),('X-Frame-Options',''),('WWW-Authenticate','Basic')]:cases.append((200,{**self.headers,key:value},self.payload))
  for response in cases:
   with self.subTest(response=response),self.assertRaises(RuntimeError):self.run_health([response])
 def test_network_timeout_is_failure(self):
  with self.assertRaises(TimeoutError):self.run_health([TimeoutError('synthetic network timeout')])
 def test_protected_rejects_missing_challenge(self):
  self.write_mode('protected');p=self.config/'health.json';p.write_text('{"username":"synthetic","password":"synthetic"}');p.chmod(0o600)
  with self.assertRaises(RuntimeError):self.run_health([(200,self.headers,self.payload)],'protected')
 def test_policy_invalid_missing_permissions_duplicates(self):
  values=['{}','{"schema":true,"mode":"public"}','{"schema":1,"mode":"automatic"}','{"schema":1,"mode":"public","extra":1}','{"schema":1,"mode":"public","mode":"protected"}','not json']
  with patch.object(d,'CONFIG',self.config),patch.object(d,'trusted',self.trusted):
   for value in values:
    self.policy.write_text(value)
    with self.subTest(value=value),self.assertRaises((RuntimeError,ValueError)):d.access_mode()
   self.write_mode('public');self.policy.chmod(0o644)
   with self.assertRaises(RuntimeError):d.access_mode()
   self.policy.unlink()
   with self.assertRaises(FileNotFoundError):d.access_mode()
 def test_mode_mismatch_fails_before_requests(self):
  with self.assertRaises(RuntimeError):self.run_health([],'protected')
  self.assertEqual(self.requests,[])
 def test_mode_drift_after_response_is_rejected(self):
  with patch.object(d,'access_mode',side_effect=['public','public','protected']),self.assertRaisesRegex(RuntimeError,'mode changed'):self.run_health([(200,self.headers,self.payload)])
 def test_existing_operation_deadline_is_enforced(self):
  with patch.object(d.time,'monotonic',side_effect=[0,121]),self.assertRaisesRegex(RuntimeError,'health deadline'):self.run_health([])
  self.assertEqual(self.requests,[])
 def test_unsafe_policy_symlink_is_rejected(self):
  other=self.config/'other';other.write_text(self.policy.read_text());self.policy.unlink();self.policy.symlink_to(other)
  with patch.object(d,'CONFIG',self.config),patch.object(d,'trusted',self.trusted),self.assertRaisesRegex(RuntimeError,'unsafe path'):d.access_mode()
 def test_redirect_handler_refuses_redirect(self):
  self.assertIsNone(d.NoRedirect().redirect_request(None,None,302,'redirect',{},'https://example.invalid'))

class PublicDeploymentRegressions(DeploymentRegressions):
 def setUp(self):
  super().setUp();(self.config/'access-mode.json').write_text('{"schema":1,"mode":"public"}')
 def health(self,path,expected,mode):
  self.assertEqual(mode,'public');super().health(path,expected,mode)
 def test_interrupted_access_transition_blocks_activation(self):
  (self.state/'access-transition.json').write_text('{}')
  with self.assertRaisesRegex(RuntimeError,'interrupted access transition'):self.run_deploy()
  self.assertEqual((self.root/'current').resolve(),self.old);self.assertEqual(self.health_calls,[])

if __name__=='__main__':unittest.main(verbosity=2)
