"""Offline, public-only Mainnet funding review. No signing, network or seed input."""
import argparse
import base64
import datetime
import hmac
import json
import re
import struct
import sys
from pathlib import Path
from coincurve import PublicKey
from reference_public import double, hash160, parse_tx, redeem, serialize, blob

MAX = 2100000000000000
ALPHABET = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz'

def require(condition, message):
    if not condition:
        raise ValueError(message)

def b58decode(text):
    require(isinstance(text, str) and 1 <= len(text) <= 120 and all(c in ALPHABET for c in text), 'Invalid Base58')
    n = 0
    for c in text:
        n = n * 58 + ALPHABET.index(c)
    raw = b'\0' * (len(text) - len(text.lstrip('1'))) + n.to_bytes((n.bit_length()+7)//8, 'big')
    require(len(raw) >= 5 and double(raw[:-4])[:4] == raw[-4:], 'Base58 checksum')
    return raw[:-4]

def b58encode(raw):
    raw += double(raw)[:4]
    n = int.from_bytes(raw, 'big')
    result = ''
    while n:
        n, r = divmod(n, 58)
        result = ALPHABET[r] + result
    return '1' * (len(raw)-len(raw.lstrip(b'\0'))) + result

def account_node(xpub):
    raw = b58decode(xpub)
    require(len(raw)==78 and raw[:5]==bytes.fromhex('0488b21e03') and raw[9:13]==bytes.fromhex('80000000') and raw[45] in (2,3), 'Expected mainnet account-zero xpub')
    return PublicKey(raw[45:]), raw[13:45]

def child(node, index):
    pub, chain = node
    data = hmac.digest(chain, pub.format(compressed=True)+index.to_bytes(4,'big'), 'sha512')
    return (pub if data[:32]==bytes(32) else pub.add(data[:32]), data[32:])

def key(node, branch, index):
    return child(child(node,branch),index)[0].format(compressed=True)

def p2wpkh(pub):
    return b'\x00\x14'+hash160(pub)

def witness_address(script):
    require(len(script)==22 and script[:2]==b'\x00\x14','Expected P2WPKH')
    alphabet='qpzry9x8gf2tvdw0s3jn54khce6mua7l'
    values=[0];acc=bits=0
    for b in script[2:]:
        acc=(acc<<8)|b;bits+=8
        while bits>=5:
            bits-=5;values.append((acc>>bits)&31)
    if bits:values.append((acc<<(5-bits))&31)
    generators=(0x3b6a57b2,0x26508e6d,0x1ea119fa,0x3d4233dd,0x2a1462b3)
    check=1
    for v in [ord(c)>>5 for c in 'bc']+[0]+[ord(c)&31 for c in 'bc']+values+[0]*6:
        top=check>>25;check=((check&0x1ffffff)<<5)^v
        for i,g in enumerate(generators):
            if (top>>i)&1:check^=g
    check^=1
    return 'bc1'+''.join(alphabet[v] for v in values+[(check>>(5*(5-i)))&31 for i in range(6)])

def parse_psbt(encoded):
    require(isinstance(encoded,str) and len(encoded)<=140000, 'PSBT size')
    raw = base64.b64decode(encoded,validate=True)
    require(base64.b64encode(raw).decode()==encoded and raw[:5]==b'psbt\xff', 'Expected canonical PSBT')
    pos=5
    def take(n):
        nonlocal pos
        require(0<=n<=len(raw)-pos,'Truncated PSBT')
        value=raw[pos:pos+n];pos+=n
        return value
    def count():
        n=take(1)[0]
        if n<253:return n
        result=int.from_bytes(take({253:2,254:4,255:8}[n]),'little')
        require(result>={253:253,254:65536,255:4294967296}[n],'Noncanonical compact integer')
        return result
    def mapping():
        result={}
        while True:
            n=count()
            if n==0:return result
            k=take(n)
            require(k not in result,'Duplicate PSBT key')
            result[k]=take(count())
    global_map=mapping()
    require(set(global_map)=={b'\0'},'Expected unsigned version-zero PSBT only')
    txraw=global_map[b'\0'];tx=parse_tx(txraw.hex())
    require(1<=len(tx['ins'])<=20 and 3<=len(tx['outs'])<=27,'Transaction dimensions')
    require(all(not script for _,script,_ in tx['ins']) and txraw==serialize(txraw[:4],tx['ins'],tx['outs'],txraw[-4:]),'Unsigned transaction encoding')
    require(txraw[:4]==b'\x02\0\0\0' and txraw[-4:]==bytes(4),'Unexpected transaction version or locktime')
    inputs=[mapping() for _ in tx['ins']]
    outputs=[mapping() for _ in tx['outs']]
    require(pos==len(raw),'Trailing PSBT data')
    return tx,inputs,outputs

def sat(n, low=0):
    require(type(n) is int and low<=n<=MAX,'Invalid amount')
    return n

def origin(fingerprint,branch,index):
    return fingerprint+struct.pack('<IIIII',0x80000054,0x80000000,0x80000000,branch,index)

def verify(review, evidence):
    require(set(review)=={'network','accountXpub','masterFingerprintHex','releases','locatorIndex','serviceScriptHex','miningFeeSats'},'Exact independent review fields required')
    require(review['network']=='mainnet','Mainnet only')
    require(isinstance(review['masterFingerprintHex'],str) and re.fullmatch('[0-9a-f]{8}',review['masterFingerprintHex']),'Master fingerprint')
    fp=bytes.fromhex(review['masterFingerprintHex']);node=account_node(review['accountXpub'])
    releases=review['releases'];idx=review['locatorIndex']
    require(isinstance(releases,list) and 1<=len(releases)<=24 and type(idx) is int and 1<=idx<=20,'Release/locator bounds')
    require(set(evidence)=={'unsignedPsbtBase64','previousTransactions'},'Exact transaction evidence fields required')
    tx,inputs,outputs=parse_psbt(evidence['unsignedPsbtBase64'])
    prev=evidence['previousTransactions']
    require(isinstance(prev,list) and 1<=len(prev)<=20,'Previous transactions required to verify fee')
    previous={}
    for raw in prev:
        record=parse_tx(raw)
        require(record['txid'] not in previous,'Duplicate previous transaction')
        previous[record['txid']]=record
    fund=key(node,0,0);fundscript=p2wpkh(fund);total=0;seen=set()
    for (outpoint,_,sequence),meta in zip(tx['ins'],inputs):
        require(sequence==bytes.fromhex('ffffffff'),'Unexpected funding input sequence')
        txid=outpoint[:32][::-1].hex();vout=int.from_bytes(outpoint[32:],'little')
        require((txid,vout) not in seen and txid in previous and vout<len(previous[txid]['outs']),'Unknown or duplicate previous output')
        seen.add((txid,vout))
        value,script=previous[txid]['outs'][vout]
        require(script==fundscript and sat(value,1),'Funding output not owned by reviewed account')
        total+=value
        expected={b'\x01':struct.pack('<Q',value)+blob(script),b'\x06'+fund:origin(fp,0,0)}
        require(meta==expected or meta=={**expected,b'\x03':b'\x01\0\0\0'},'Funding metadata mismatch or unexpected signature')
    sat(total,1)
    expected=[];expected_meta=[];report=[];last=''
    for i,row in enumerate(releases):
        require(set(row)=={'date','amountSats'} and isinstance(row['date'],str),'Exact release fields')
        date=datetime.date.fromisoformat(row['date'])
        require(date.isoformat()==row['date'] and '1985-11-06'<=row['date']<='2105-12-31' and row['date']>last,'Invalid release date/order')
        last=row['date'];timestamp=int(datetime.datetime.combine(date,datetime.time(),datetime.timezone.utc).timestamp())
        script_hash=hash160(redeem(timestamp,key(node,1,i)));script=b'\xa9\x14'+script_hash+b'\x87'
        amount=sat(row['amountSats'],546);expected.append((amount,script));expected_meta.append({})
        report.append({'role':'release','date':last,'amountSats':amount,'address':b58encode(b'\x05'+script_hash)})
    service=review['serviceScriptHex']
    require(isinstance(service,str) and re.fullmatch('0014[0-9a-f]{40}',service),'Independently confirmed service P2WPKH script required')
    fee=1000+250*(len(releases)-1);expected.append((fee,bytes.fromhex(service)));expected_meta.append({})
    locator=key(node,0,idx+2);expected.append((546,p2wpkh(locator)));expected_meta.append({b'\x02'+locator:origin(fp,0,idx+2)})
    mining=sat(review['miningFeeSats'],1);require(mining<=100000,'Mining fee exceeds safety bound')
    change=total-sum(v for v,_ in expected)-mining
    require(change==0 or change>=546,'Invalid change or reviewed fee')
    if change:
        payout=key(node,0,1);expected.append((change,p2wpkh(payout)));expected_meta.append({b'\x02'+payout:origin(fp,0,1)})
    require(tx['outs']==expected,'Unexpected output, amount, release date, destination or order')
    require(outputs==expected_meta,'Missing or incorrect wallet output origins')
    return {'result':'MATCH','unsignedTxid':tx['txid'],'releases':report,'serviceFeeSats':fee,'serviceScriptHex':service,
        'serviceAddress':witness_address(bytes.fromhex(service)),'locatorSats':546,'locatorAddress':witness_address(p2wpkh(locator)),'locatorScriptHex':p2wpkh(locator).hex(),'changeSats':change,
        'changeAddress':witness_address(p2wpkh(key(node,0,1))) if change else None,
        'changeScriptHex':p2wpkh(key(node,0,1)).hex() if change else None,'verifiedMiningFeeSats':mining,
        'limitations':'No chain confirmation, unspentness, ownership of service wallet, hardware behavior or signing authorization established.'}

def read(path):
    with Path(path).open('rb') as stream:
        data=stream.read(4000001)
    require(len(data)<=4000000,'Input file size exceeded')
    def unique(pairs):
        result={}
        for key,value in pairs:
            require(key not in result,'Duplicate JSON field')
            result[key]=value
        return result
    return json.loads(data,object_pairs_hook=unique)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('independent_review_json');parser.add_argument('untrusted_transaction_evidence_json')
    args=parser.parse_args()
    try:
        print(json.dumps(verify(read(args.independent_review_json),read(args.untrusted_transaction_evidence_json)),indent=2))
    except (ValueError,TypeError,KeyError,OverflowError,IndexError,OSError):
        print('STOP: malformed or mismatched transaction evidence. Do not sign.',file=sys.stderr)
        sys.exit(1)
