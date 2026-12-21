"""Shared independent public Bitcoin serialization primitives."""
import hashlib, re, struct

def sha(data): return hashlib.sha256(data).digest()
def double(data): return sha(sha(data))
def hash160(data): return hashlib.new("ripemd160", sha(data)).digest()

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
