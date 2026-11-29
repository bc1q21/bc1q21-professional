"""Actual isolated Core qualification, requiring an existing trusted bitcoind binary.
Never connects to the owner's existing node; no real words or Mainnet. No downloads.
"""
import argparse, base64, datetime, http.server, json, os, pathlib, socket, subprocess, tempfile, threading, time, urllib.request
from decimal import Decimal

ROOT = pathlib.Path(__file__).resolve().parents[3]
GENESIS = '0f9188f13cb7b2c71f2a335e3a4fc328bf5beb436012afca590b1a11466e2206'

def run(binary):
    binary = pathlib.Path(binary).resolve()
    if not binary.is_file(): raise RuntimeError('Trusted bitcoind executable required; no qualification executed')
    work = pathlib.Path(tempfile.mkdtemp(prefix='professional-seed-only-regtest-'))
    data = work / 'core'; data.mkdir(); conf = data / 'bitcoin.conf'; conf.write_text('')
    with socket.socket() as sock: sock.bind(('127.0.0.1', 0)); port = sock.getsockname()[1]
    log = open(work / 'core.log', 'wb')
    process = subprocess.Popen([str(binary), '-regtest=1', '-server=1', '-listen=0', '-connect=0', '-dnsseed=0', '-discover=0', '-txindex=1', '-datadir='+str(data), '-conf='+str(conf), '-rpcbind=127.0.0.1', '-rpcallowip=127.0.0.1', '-rpcport='+str(port)], stdout=log, stderr=log)
    cookie = data / 'regtest' / '.cookie'
    def rpc(method, params=None, wallet=False):
        token = base64.b64encode(cookie.read_bytes().strip()).decode()
        url = 'http://127.0.0.1:'+str(port)+('/wallet/qualification' if wallet else '/')
        request = urllib.request.Request(url, data=json.dumps({'jsonrpc':'2.0','id':1,'method':method,'params':params or []}).encode(), headers={'Authorization':'Basic '+token,'Content-Type':'application/json'})
        with urllib.request.urlopen(request, timeout=30) as response: result=json.load(response)
        if result.get('error'): raise RuntimeError('Controlled RPC failed: '+method)
        return result['result']
    def node(mode, **args):
        command = ['node', '--experimental-loader='+str(ROOT/'Professional/recovery-proof/dependency-loader.mjs'), str(ROOT/'Professional/independent-recovery/tests/synthetic-driver.mjs')]
        done = subprocess.run(command, input=json.dumps({'mode':mode,**args}), text=True, capture_output=True, cwd=ROOT, timeout=120, check=True)
        return json.loads(done.stdout)
    def cli(*args):
        subprocess.run(['node','--experimental-loader='+str(ROOT/'Professional/recovery-proof/dependency-loader.mjs'),str(ROOT/'Professional/independent-recovery/online-cli.mjs'),*map(str,args)],cwd=ROOT,check=True,timeout=240)
    server = None
    try:
        deadline=time.monotonic()+60
        while True:
            if process.poll() is not None: raise RuntimeError('New isolated Core failed; existing services untouched')
            try:
                if cookie.exists() and rpc('getblockchaininfo')['chain']=='regtest': break
            except Exception: pass
            if time.monotonic()>deadline: raise RuntimeError('New isolated node startup timed out')
            time.sleep(.1)
        assert rpc('getblockhash',[0])==GENESIS and rpc('getblockcount')==0
        rpc('setnetworkactive',[False]);rpc('createwallet',{'wallet_name':'qualification'})
        mining=rpc('getnewaddress',wallet=True);rpc('generatetoaddress',[101,mining])
        now=datetime.datetime.fromtimestamp(rpc('getblock', [rpc('getbestblockhash')])['time'], datetime.timezone.utc)
        start=(now.replace(day=1)+datetime.timedelta(days=32)).replace(day=1).date().isoformat()
        template=node('template',start=start)
        rpc('sendmany',{'dummy':'','amounts':{a:s/100000000 for a,s in template['outputs'].items()},'fee_rate':2},wallet=True);rpc('generatetoaddress',[1,mining])
        first=template['releases'][0]['locktime'];second=template['releases'][1]['locktime']
        rpc('setmocktime',[first]);rpc('generatetoaddress',[6,mining]);assert rpc('getblockchaininfo')['mediantime']==first
        # Test-only Esplora facade built from this independent node's public chain data.
        cache={}
        def index():
            key=(rpc('getbestblockhash'),tuple(sorted(rpc('getrawmempool'))))
            if cache.get('key')==key: return cache
            txs={};history={};previous={};spends={}
            for height in range(rpc('getblockcount')+1):
                blockhash=rpc('getblockhash',[height]);block=rpc('getblock',[blockhash,2])
                for tx in block['tx']:
                    status={'confirmed':True,'block_height':height,'block_hash':blockhash,'block_time':block['time']};txid=tx['txid'];addresses=set()
                    raw=tx.get('hex') or rpc('getrawtransaction',[txid,False,blockhash]);txs[txid]={'raw':raw,'status':status,'tx':tx}
                    for vin in tx['vin']:
                        if 'txid' in vin:
                            outpoint=(vin['txid'],vin['vout']);spends[outpoint]={'spent':True,'txid':txid,'vin':0,'status':status}
                            if previous.get(outpoint): addresses.add(previous[outpoint])
                    for out in tx['vout']:
                        address=out['scriptPubKey'].get('address');previous[(txid,out['n'])]=address
                        if address: addresses.add(address)
                    for address in addresses: history.setdefault(address,[]).append({'txid':txid,'status':status})
            for txid in key[1]:
                tx=rpc('getrawtransaction',[txid,True]);status={'confirmed':False};txs[txid]={'raw':tx['hex'],'status':status,'tx':tx}
                for i,vin in enumerate(tx['vin']):
                    if 'txid' in vin: spends[(vin['txid'],vin['vout'])]={'spent':True,'txid':txid,'vin':i,'status':status}
            cache.clear();cache.update(key=key,txs=txs,history=history,spends=spends);return cache
        class API(http.server.BaseHTTPRequestHandler):
            def log_message(self,*_): pass
            def reply(self,data,code=200):
                raw=(data if isinstance(data,str) else json.dumps(data)).encode();self.send_response(code);self.end_headers();self.wfile.write(raw)
            def do_GET(self):
                p=self.path.split('/');idx=index()
                if self.path=='/block-height/0': return self.reply(GENESIS)
                if self.path=='/blocks/tip/hash': return self.reply(rpc('getbestblockhash'))
                if self.path=='/fee-estimates': return self.reply({'6':2,'12':1})
                if p[1]=='block':
                    b=rpc('getblockheader',[p[2]])
                    return self.reply({'in_best_chain':b['confirmations']>0,'height':b['height']} if len(p)>3 else {'id':p[2],'height':b['height'],'mediantime':b['mediantime'],'timestamp':b['time']})
                if p[1]=='address':
                    rows=list(reversed(idx['history'].get(p[2],[])))
                    if len(p)>5:
                        cursor=p[5];ids=[r['txid'] for r in rows]
                        if cursor not in ids: return self.reply('unknown cursor',404)
                        rows=rows[ids.index(cursor)+1:]
                    return self.reply(rows[:25])
                if p[1]=='tx' and p[2] in idx['txs']:
                    t=idx['txs'][p[2]]
                    if p[3]=='hex': return self.reply(t['raw'])
                    if p[3]=='status': return self.reply(t['status'])
                    if p[3]=='outspends': return self.reply([idx['spends'].get((p[2],i),{'spent':False}) for i in range(len(t['tx']['vout']))])
                self.reply('not found',404)
            def do_POST(self):
                if self.path!='/tx': return self.reply('not found',404)
                if rpc('getblockchaininfo')['chain']!='regtest': return self.reply('wrong chain',403)
                raw=self.rfile.read(int(self.headers['Content-Length'])).decode()
                self.reply(rpc('sendrawtransaction',[raw]))
        server=http.server.ThreadingHTTPServer(('127.0.0.1',0),API);thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
        url='http://127.0.0.1:'+str(server.server_port)
        # Fresh recovery begins from only the disposable words inside the new offline driver.
        accounts=work/'recovered-public-accounts.json';accounts.write_text(json.dumps(node('account')))
        inventory=work/'inventory.json';cli('discover',accounts,url,inventory)
        inv=json.loads(inventory.read_text());assert len(inv['accounts'][0]['releases'])==3
        assert not any(r['mature'] for a in inv['accounts'] for r in a['releases'])
        rpc('setmocktime',[first+1]);rpc('generatetoaddress',[6,mining]);assert first<rpc('getblockchaininfo')['mediantime']<second
        proposal=work/'proposal.json';cli('prepare',inventory,url,proposal,0,'0')
        bundle=node('sign',proposal=json.loads(proposal.read_text()));signed=work/'signed.json';signed.write_text(json.dumps(bundle))
        assert rpc('testmempoolaccept',[[bundle['rawTransactionHex']]])[0]['allowed'] is True
        cli('broadcast',signed,url,'APPROVE');rpc('generatetoaddress',[1,mining]);cli('observe',signed,url)
        claim=rpc('getrawtransaction',[bundle['txid'],True]);assert claim['confirmations']>=1
        assert len(claim['vout'])==1 and int(Decimal(str(claim['vout'][0]['value']))*100000000)==bundle['request']['payoutSats']
        parent=bundle['request']['creatorTxid'];assert rpc('gettxout',[parent,bundle['request']['releases'][0]['vout']]) is None
        for r in json.loads(inventory.read_text())['accounts'][0]['releases'][1:]: assert rpc('gettxout',[parent,r['vout']]) is not None
        assert rpc('getblockchaininfo')['mediantime']<second
        receipt={'result':'PASS','actualCore':True,'network':'regtest','claimTxid':bundle['txid'],'payoutSats':bundle['request']['payoutSats'],'feeSats':bundle['feeSats'],'manufacturerRequired':False,'ownerWordsUsed':False}
        (work/'QUALIFICATION_RECEIPT.json').write_text(json.dumps(receipt,indent=2));print(json.dumps(receipt));print('Evidence directory:',work)
    finally:
        if server: server.shutdown();server.server_close()
        try:
            if process.poll() is None and cookie.exists(): rpc('stop')
        except Exception: pass
        try: process.wait(timeout=15)
        except subprocess.TimeoutExpired: process.terminate();process.wait(timeout=15)
        log.close()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument('--bitcoind',required=True)
    run(parser.parse_args().bitcoind)
