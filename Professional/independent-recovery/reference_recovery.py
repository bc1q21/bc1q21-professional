"""Independent reference: public BIP39/BIP32/P2SH/CLTV/SIGHASH, no bc1q21 application imports.
Offline only. Optional cryptography package supplies standard secp256k1 primitives.
"""
import datetime, hashlib, hmac, json, os, pathlib, re, stat, struct, unicodedata
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec, utils

N = 0xFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFEBAAEDCE6AF48A03BBFD25E8CD0364141
GENESIS = '0f9188f13cb7b2c71f2a335e3a4fc328bf5beb436012afca590b1a11466e2206'

def sha(data): return hashlib.sha256(data).digest()
def double(data): return sha(sha(data))
def hash160(data): return hashlib.new('ripemd160', sha(data)).digest()
def public(key): return ec.derive_private_key(key, ec.SECP256K1()).public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.CompressedPoint)
def words():
    text = (pathlib.Path(__file__).with_name('bip39-english.mjs')).read_text()
    return json.loads(text[text.index('Object.freeze(')+14:text.rindex(');')])
def root(phrase):
    wordlist = words(); parts = unicodedata.normalize('NFKD',phrase).strip().split()
    if len(parts)!=12 or any(w not in wordlist for w in parts): raise ValueError('Invalid English BIP39 phrase')
    bits=''.join(format(wordlist.index(w),'011b') for w in parts); entropy=int(bits[:128],2).to_bytes(16,'big')
    if int(bits[128:],2)!=sha(entropy)[0]>>4: raise ValueError('Invalid BIP39 checksum')
    seed=hashlib.pbkdf2_hmac('sha512',' '.join(parts).encode(),'mnemonic'.encode(),2048)
    out=hmac.new(b'Bitcoin seed',seed,hashlib.sha512).digest(); key=int.from_bytes(out[:32],'big')
    if not 0<key<N: raise ValueError('Invalid BIP32 root')
    return key,out[32:]
def derive(node,path):
    key,chain=node
    for number in path:
        data=(b'\0'+key.to_bytes(32,'big') if number>=0x80000000 else public(key))+number.to_bytes(4,'big')
        out=hmac.new(chain,data,hashlib.sha512).digest(); tweak=int.from_bytes(out[:32],'big')
        if tweak>=N or (key+tweak)%N==0: raise ValueError('Invalid BIP32 child')
        key=(key+tweak)%N;chain=out[32:]
    return key,chain

def varint(n):
    if n<253: return bytes([n])
    if n<=65535:return b'\xfd'+struct.pack('<H',n)
    if n<=0xffffffff:return b'\xfe'+struct.pack('<I',n)
    return b'\xff'+struct.pack('<Q',n)
def blob(b):return varint(len(b))+b
def parse_tx(text):
    if not isinstance(text,str) or len(text)>4000000 or not re.fullmatch('[0-9a-f]+',text):raise ValueError('Invalid transaction')
    raw=bytes.fromhex(text);pos=0
    def take(n):
        nonlocal pos
        if pos+n>len(raw):raise ValueError('Truncated transaction')
        out=raw[pos:pos+n];pos+=n;return out
    def count():
        n=take(1)[0]
        if n>=253:n=int.from_bytes(take({253:2,254:4,255:8}[n]),'little')
        if n>100000:raise ValueError('Transaction bound exceeded')
        return n
    version=take(4);witness=raw[pos:pos+2]==b'\0\1'
    if witness:take(2)
    ins=[]
    for _ in range(count()):
        prev=take(36);script=take(count());seq=take(4);ins.append((prev,script,seq))
    outs=[]
    for _ in range(count()):outs.append((int.from_bytes(take(8),'little'),take(count())))
    if witness:
        for _ in ins:
            for _ in range(count()):take(count())
    lock=take(4)
    if pos!=len(raw):raise ValueError('Trailing transaction bytes')
    if any(v>2100000000000000 for v,_ in outs) or sum(v for v,_ in outs)>2100000000000000:raise ValueError('Invalid Bitcoin money range')
    stripped=serialize(version,ins,outs,lock)
    return {'txid':double(stripped)[::-1].hex(),'ins':ins,'outs':outs}
def serialize(version,ins,outs,lock):
    return version+varint(len(ins))+b''.join(p+blob(s)+q for p,s,q in ins)+varint(len(outs))+b''.join(struct.pack('<Q',v)+blob(s) for v,s in outs)+lock

def redeem(timestamp,pub):
    value=timestamp.to_bytes((timestamp.bit_length()+7)//8,'little')
    if value[-1]&128:value+=b'\0'
    return blob(value)+b'\xb1\x75'+blob(pub)+b'\xac'

def recover(phrase,chain,confirm,rate=2):
    if chain.get('network')!='regtest' or chain.get('genesis')!=GENESIS:raise ValueError('Regtest chain required')
    tip=chain['tip'];mtp=tip['mediantime']
    if type(mtp) is not int or mtp<0 or not 1<=rate<=1000:raise ValueError('Invalid public chain/fee data')
    candidates={};seen=set()
    if not isinstance(chain.get('transactions'),list) or len(chain['transactions'])>10000:raise ValueError('Public chain index bound')
    for item in chain['transactions']:
        tx=parse_tx(item['rawTransactionHex'])
        for vout in item['unspentVouts']:
            if type(vout) is not int or vout<0 or vout>=len(tx['outs']) or (tx['txid'],vout) in seen:raise ValueError('Invalid/duplicate public outpoint')
            seen.add((tx['txid'],vout))
            if len(seen)>10000:raise ValueError('Public outpoint bound exceeded')
            value,script=tx['outs'][vout]
            if len(script)==23 and script[:2]==b'\xa9\x14' and script[-1:]==b'\x87':candidates.setdefault(script,[]).append((tx['txid'],vout,value))
    master=root(phrase);found=[]
    first=datetime.date(1985,11,6);last=datetime.date(2105,12,31)
    for coin in (0,1):
        account=derive(master,[84+0x80000000,coin+0x80000000,0x80000000])
        destination=derive(account,[0,1]);dest=b'\0\x14'+hash160(public(destination[0]))
        for index in range(24):
            child=derive(account,[1,index]);pub=public(child[0]);date=first
            while date<=last:
                timestamp=int(datetime.datetime.combine(date,datetime.time(),datetime.timezone.utc).timestamp());script=redeem(timestamp,pub);locked=b'\xa9\x14'+hash160(script)+b'\x87'
                for txid,vout,value in candidates.get(locked,[]):found.append({'txid':txid,'vout':vout,'valueSats':value,'locktime':timestamp,'redeem':script,'key':child[0],'destination':dest,'date':date.isoformat()})
                date+=datetime.timedelta(days=1)
    eligible=[r for r in found if r['locktime']<mtp]
    if not eligible:raise ValueError('No mature unspent supported releases')
    txid=eligible[0]['txid'];chosen=[r for r in eligible if r['txid']==txid]
    if len(chosen)>24:raise ValueError('Release bound exceeded')
    principal=sum(r['valueSats'] for r in chosen);destination=chosen[0]['destination'];lock=struct.pack('<I',max(r['locktime'] for r in chosen));version=struct.pack('<i',2)
    ins=[(bytes.fromhex(txid)[::-1]+struct.pack('<I',r['vout']),b'',b'\xfd\xff\xff\xff') for r in chosen]
    maxins=[(p,blob(bytes(73))+blob(r['redeem']),q) for (p,_,q),r in zip(ins,chosen)]
    fee=len(serialize(version,maxins,[(546,destination)],lock))*rate;payout=principal-fee
    if payout<546 or fee>100000:raise ValueError('Fee/dust safety limit')
    review={'network':'regtest','principalSats':principal,'payoutSats':payout,'feeSats':fee,'destinationScriptHex':destination.hex(),'locktime':int.from_bytes(lock,'little')}
    if confirm(review) is not True:raise ValueError('Explicit offline signing approval required')
    signed=[]
    for i,r in enumerate(chosen):
        preins=[(p,r['redeem'] if j==i else b'',q) for j,(p,_,q) in enumerate(ins)]
        digest=double(serialize(version,preins,[(payout,destination)],lock)+struct.pack('<I',1))
        signature=ec.derive_private_key(r['key'],ec.SECP256K1()).sign(digest,ec.ECDSA(utils.Prehashed(hashes.SHA256())))
        a,b=utils.decode_dss_signature(signature);signature=utils.encode_dss_signature(a,min(b,N-b))+b'\x01'
        signed.append((ins[i][0],blob(signature)+blob(r['redeem']),ins[i][2]))
    raw=serialize(version,signed,[(payout,destination)],lock)
    if len(raw)*rate>fee:raise ValueError('Signed size exceeded bound')
    return {**review,'rawTransactionHex':raw.hex(),'txid':double(raw)[::-1].hex(),'recoveredReleases':len(found),'selectedVouts':[r['vout'] for r in chosen]}

def load_public_chain(path):
    if pathlib.Path(path).is_symlink():raise ValueError('Public JSON must not be a symlink')
    fd=os.open(path,os.O_RDONLY|getattr(os,'O_NOFOLLOW',0)|getattr(os,'O_NONBLOCK',0))
    with os.fdopen(fd,'rb') as stream:
        if not stat.S_ISREG(os.fstat(stream.fileno()).st_mode):raise ValueError('Regular public JSON required')
        data=stream.read(2000001)
    if len(data)>2000000:raise ValueError('Public JSON bound exceeded')
    return json.loads(data)

if __name__=='__main__':
    import argparse, getpass, sys
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('public_chain_json');parser.add_argument('new_signed_json');parser.add_argument('--rate',type=int,default=2)
    args=parser.parse_args()
    if not sys.stdin.isatty():parser.error('Use a trusted physically offline interactive terminal; never pipe real words')
    phrase=getpass.getpass('12 English words, offline only: ')
    def approve(review):
        print(json.dumps(review,indent=2));return input('Type SIGN for this exact payout and fee: ')=='SIGN'
    try:
        result=recover(phrase,load_public_chain(args.public_chain_json),approve,args.rate)
        fd=os.open(args.new_signed_json,os.O_WRONLY|os.O_CREAT|os.O_EXCL,0o600)
        with os.fdopen(fd,'w',encoding='utf8') as stream:json.dump(result,stream,indent=2)
    except Exception:
        print('Reference recovery stopped; no secret values printed',file=sys.stderr);sys.exit(1)
    finally:phrase=''
