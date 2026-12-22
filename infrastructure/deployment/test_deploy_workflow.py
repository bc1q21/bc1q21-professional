"""Synthetic host-pin and SSH command tests; never contacts GitHub or a server."""
import os,pathlib,subprocess,tempfile,unittest
ROOT=pathlib.Path(__file__).resolve().parents[2]
WORKFLOW=ROOT/'.github/workflows/deploy-professional.yml'
PIN='SHA256:'+'A'*43
BAD='SHA256:'+'B'*43
def shell():
 lines=WORKFLOW.read_text().split('        run: |\n',1)[1].splitlines()
 return '\n'.join(x[10:] for x in lines)+'\n'
class WorkflowTests(unittest.TestCase):
 def invoke(self,pin=PIN,host='example.invalid'):
  with tempfile.TemporaryDirectory() as t:
   d=pathlib.Path(t)
   def stub(name,body):
    p=d/name;p.write_text('#!/bin/bash\nset -eu\n'+body);p.chmod(0o700)
   stub('ssh-keyscan',"printf '%s\\n' 'example.invalid ssh-ed25519 synthetic-untrusted' 'example.invalid ssh-ed25519 synthetic-pinned'\n")
   stub('ssh-keygen',"if grep -q synthetic-pinned \"$4\"; then echo '256 "+PIN+" synthetic'; else echo '256 "+BAD+" synthetic'; fi\n")
   stub('ssh','''for arg in "$@"; do
 case "$arg" in
   UserKnownHostsFile=*) cat "${arg#*=}" > "$LOG" ;;
 esac
done
printf '%s\\n' "$@" >> "$LOG"
''')
   env={**os.environ,'PATH':str(d)+':'+os.environ['PATH'],'DEPLOY_HOST':host,'DEPLOY_USER':'professional-deploy','DEPLOY_KEY':'synthetic-only','HOST_FINGERPRINT':pin,'RELEASE_SHA':'a'*40,'LOG':str(d/'log')}
   p=subprocess.run(['bash','-c',shell()],env=env,stdout=subprocess.PIPE,stderr=subprocess.PIPE,text=True)
   return p,(d/'log').read_text() if (d/'log').exists() else ''
 def test_shell_syntax(self):
  p=subprocess.run(['bash','-n'],input=shell(),text=True,capture_output=True);self.assertEqual(p.returncode,0,p.stderr)
 def test_only_pinned_host_reaches_ssh(self):
  p,log=self.invoke();self.assertEqual(p.returncode,0,p.stderr)
  self.assertIn('synthetic-pinned',log);self.assertNotIn('synthetic-untrusted',log)
  self.assertIn('StrictHostKeyChecking=yes',log);self.assertIn('deploy '+'a'*40,log)
 def test_unknown_fingerprint_refused(self):
  p,log=self.invoke(pin='SHA256:'+'C'*43);self.assertNotEqual(p.returncode,0);self.assertEqual(log,'')
 def test_invalid_host_refused(self):
  p,log=self.invoke(host='-oProxyCommand=bad');self.assertNotEqual(p.returncode,0);self.assertEqual(log,'')
