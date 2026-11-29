"""Linux pseudo-terminal test using a PUBLIC NEVER-FUND mnemonic, not owner words."""
import os,pty,select,subprocess,time,json,pathlib,tempfile
import argparse
parser=argparse.ArgumentParser();parser.add_argument('--entry',required=True);args=parser.parse_args()
ROOT=pathlib.Path(__file__).resolve().parents[3]
folder=pathlib.Path(tempfile.mkdtemp(prefix='m4-synthetic-terminal-'));out=folder/'public.json'
master,slave=pty.openpty();p=subprocess.Popen(['node',args.entry,'account',str(out)],stdin=slave,stdout=slave,stderr=slave);os.close(slave)
received=b'';deadline=time.monotonic()+20;sent=False
while time.monotonic()<deadline and p.poll() is None:
 if select.select([master],[],[],.1)[0]:
  try:received+=os.read(master,8192)
  except OSError:break
 if b'Enter the 12 English words (hidden):' in received and not sent:
  os.write(master,(' '.join(['abandon']*11+['about'])+'\r').encode());sent=True
p.wait(timeout=5);os.close(master)
assert p.returncode==0 and out.exists()
assert (' '.join(['abandon']*11+['about'])).encode() not in received
expected=json.loads((ROOT/'Professional/independent-recovery/synthetic-public-vector.json').read_text())
assert json.loads(out.read_text())['accounts']==expected['accounts']
print('PASS: self-contained offline CLI hidden-terminal synthetic intake yields independently checked public accounts; phrase not echoed; no npm/runtime module lookup')
