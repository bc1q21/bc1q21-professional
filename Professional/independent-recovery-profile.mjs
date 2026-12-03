import {ACTIVE_NETWORK_PROFILE,activeBitcoinNetwork,assertRecordNetwork} from './network-profiles.mjs';
// Browser-compatible PUBLIC derivation/validation. No storage, RPC or secrets.
import {Buffer} from 'buffer';
import bitcoin from 'bitcoinjs-lib';
import bs58check from 'bs58check';
import {hmac} from '@noble/hashes/hmac';
import {sha512} from '@noble/hashes/sha512';
import {secp256k1} from '@noble/curves/secp256k1';
export const RECOVERY_PROFILE=Object.freeze({id:'professional-public-date-discovery-v1',accountPath:"m/84'/0'/0'",accountPaths:ACTIVE_NETWORK_PROFILE.accountPaths,firstDate:'1985-11-06',lastDate:'2105-12-31',maxReleases:24,minDiscoveryIndex:1,maxDiscoveryIndex:20,discoveryValueSats:546});
const fail=m=>{throw Error('Independent recovery profile: '+m);};
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function deriveRecoveryPublicKeys(publicAccount,index){
 const p=RECOVERY_PROFILE;
 if(!publicAccount||Object.keys(publicAccount).sort().join(',')!=='accountPath,accountXpub,masterFingerprintHex'||!p.accountPaths.includes(publicAccount.accountPath)||!/^[0-9a-f]{8}$/.test(publicAccount.masterFingerprintHex)||!/^xpub[1-9A-HJ-NP-Za-km-z]{100,120}$/.test(publicAccount.accountXpub))fail('Public account export with exact origin required');
 if(!Number.isInteger(index)||index<p.minDiscoveryIndex||index>p.maxDiscoveryIndex)fail('Discovery index must be 1–20');
 const raw=Buffer.from(bs58check.decode(publicAccount.accountXpub));
 if(raw.length!==78||raw.readUInt32BE(0)!==0x0488b21e||raw[4]!==3||raw.readUInt32BE(9)!==0x80000000)fail('Expected depth-three account-zero xpub');
 const child=(n,i)=>{
  const b=Buffer.alloc(4);b.writeUInt32BE(i);const out=hmac(sha512,n.chain,Buffer.concat([n.pub,b])),k=BigInt('0x'+Buffer.from(out.subarray(0,32)).toString('hex'));
  if(k>=secp256k1.CURVE.n)fail('Invalid BIP32 child');
  const parent=secp256k1.ProjectivePoint.fromHex(n.pub),point=k===0n?parent:parent.add(secp256k1.ProjectivePoint.BASE.multiply(k));
  if(point.equals(secp256k1.ProjectivePoint.ZERO))fail('Invalid BIP32 point');
  return {pub:Buffer.from(point.toRawBytes(true)),chain:Buffer.from(out.subarray(32))};
 };
 const root={pub:raw.subarray(45,78),chain:raw.subarray(13,45)},receive=child(root,0),release=child(root,1);
 const record=(n,path)=>({publicKeyHex:n.pub.toString('hex'),masterFingerprintHex:publicAccount.masterFingerprintHex,path});
 return {funding:record(child(receive,0),`${publicAccount.accountPath}/0/0`),discovery:record(child(receive,index+2),`${publicAccount.accountPath}/0/${index+2}`),destination:record(child(receive,1),`${publicAccount.accountPath}/0/1`),
  recipient:Array.from({length:p.maxReleases},(_,i)=>record(child(release,i),`${publicAccount.accountPath}/1/${i}`))};
}
export function discoveryForPlan({plan,wallet,publicAccount,index}){
 const p=RECOVERY_PROFILE,keys=deriveRecoveryPublicKeys(publicAccount,index);
 if(!Array.isArray(plan.releases)||plan.releases.length<1||plan.releases.length>p.maxReleases)fail('Unsupported release count');
 if(wallet.recipient.length!==plan.releases.length)fail('Recipient key count mismatch');
 plan.releases.forEach((r,i)=>{
  if(r.date<p.firstDate||r.date>p.lastDate)fail('Date outside recovery search bounds');
  const k=wallet.recipient[i],expected=keys.recipient[i];
  if(!k||!same([k.publicKeyHex,k.masterFingerprintHex,k.path],[expected.publicKeyHex,expected.masterFingerprintHex,expected.path]))fail('Release keys must match beneficiary account at /1/0–23');
 });
 const script=bitcoin.payments.p2wpkh({pubkey:Buffer.from(keys.discovery.publicKeyHex,'hex'),network:activeBitcoinNetwork(bitcoin)}).output;
 return {profile:p.id,index,publicAccount:{...publicAccount},key:keys.discovery,valueSats:p.discoveryValueSats,scriptPubKeyHex:script.toString('hex')};
}
export function validateDiscoveryIntent(intent){
 assertRecordNetwork(intent,{legacyRegtest:true});
 const d=intent.discovery;if(!d||d.profile!==RECOVERY_PROFILE.id)fail('Discovery output/profile required');
 const keys=deriveRecoveryPublicKeys(d.publicAccount,d.index);
 const plan={releases:intent.gifts.map(g=>({date:g.date}))};
 const expected=discoveryForPlan({plan,wallet:{recipient:keys.recipient.slice(0,intent.gifts.length)},publicAccount:d.publicAccount,index:d.index});
 if(!d.key||Object.keys(d.key).sort().join(',')!=='masterFingerprintHex,path,publicKeyHex')fail('Unexpected discovery signer fields');
 if(Object.keys(d).sort().join(',')!==Object.keys(expected).sort().join(',')||!same([d.profile,d.index,d.publicAccount.accountXpub,d.publicAccount.accountPath,d.publicAccount.masterFingerprintHex,d.key?.publicKeyHex,d.key?.path,d.key?.masterFingerprintHex,d.valueSats,d.scriptPubKeyHex],[expected.profile,expected.index,expected.publicAccount.accountXpub,expected.publicAccount.accountPath,expected.publicAccount.masterFingerprintHex,expected.key.publicKeyHex,expected.key.path,expected.key.masterFingerprintHex,expected.valueSats,expected.scriptPubKeyHex]))fail('Discovery output changed');
 intent.gifts.forEach((g,i)=>{
  const t=Date.parse(g.date+'T00:00:00Z')/1000;
  if(!Number.isInteger(t)||new Date(t*1000).toISOString().slice(0,10)!==g.date||t!==g.locktime)fail('Invalid release date/locktime');
  const redeem=bitcoin.script.compile([bitcoin.script.number.encode(t),bitcoin.opcodes.OP_CHECKLOCKTIMEVERIFY,bitcoin.opcodes.OP_DROP,Buffer.from(keys.recipient[i].publicKeyHex,'hex'),bitcoin.opcodes.OP_CHECKSIG]);
  if(bitcoin.payments.p2sh({redeem:{output:redeem},network:activeBitcoinNetwork(bitcoin)}).output.toString('hex')!==g.scriptPubKeyHex)fail('Gift output differs from recoverable beneficiary key');
 });
 return d;
}

// Gift-only public access locator. No account xpub, origin, personal data or secret.
// Fragment contents intentionally reveal this gift's CLTV scripts and schedule.
const publicBase64=b=>b.toString('base64').replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const publicGiftBase='https://professional.bc1q21.com/recipient-gift-specific-prototype.html';
export function giftAccessURL(raw,releases){
 const tx=bitcoin.Transaction.fromHex(raw);if(!Array.isArray(releases)||releases.length<1||releases.length>24)fail('Invalid public gift release count');
 const parts=[Buffer.from([1,ACTIVE_NETWORK_PROFILE.id==='mainnet'?0:1]),Buffer.from(tx.getId(),'hex'),Buffer.from([releases.length])];
 releases.forEach((r,i)=>{if(r.vout!==i||typeof r.redeemScriptHex!=='string'||! /^(?:[a-f0-9]{2}){1,80}$/.test(r.redeemScriptHex))fail('Invalid public gift script');const script=Buffer.from(r.redeemScriptHex,'hex');parts.push(Buffer.from([r.vout,script.length]),script);});
 const token=publicBase64(Buffer.concat(parts));inspectGiftAccess(token,raw);return publicGiftBase+'#gift='+token;
}
export function inspectGiftAccess(token,raw=null){
 if(typeof token!=='string'||! /^[A-Za-z0-9_-]{48,3500}$/.test(token))fail('Invalid public gift link');
 const b=Buffer.from(token.replace(/-/g,'+').replace(/_/g,'/'),'base64');if(publicBase64(b)!==token||b[0]!==1||b[1]!== (ACTIVE_NETWORK_PROFILE.id==='mainnet'?0:1))fail('Public gift network/version mismatch');
 const txid=b.subarray(2,34).toString('hex'),count=b[34];if(count<1||count>24)fail('Invalid public gift release count');let offset=35;const releases=[];
 for(let i=0;i<count;i++){
  const vout=b[offset++],length=b[offset++];if(vout!==i||!length||length>80||offset+length>b.length)fail('Invalid public gift script bounds');
  const redeem=b.subarray(offset,offset+=length),chunks=bitcoin.script.decompile(redeem);
  if(!chunks||chunks.length!==5||!Buffer.isBuffer(chunks[0])||chunks[1]!==bitcoin.opcodes.OP_CHECKLOCKTIMEVERIFY||chunks[2]!==bitcoin.opcodes.OP_DROP||!Buffer.isBuffer(chunks[3])||chunks[3].length!==33||chunks[4]!==bitcoin.opcodes.OP_CHECKSIG)fail('Unsupported public gift script');
  const locktime=bitcoin.script.number.decode(chunks[0],5,true),date=new Date(locktime*1000).toISOString().slice(0,10);if(!Number.isInteger(locktime)||locktime<500000000||date<RECOVERY_PROFILE.firstDate||date>RECOVERY_PROFILE.lastDate||Date.parse(date+'T00:00:00Z')/1000!==locktime)fail('Invalid public gift date');
  secp256k1.ProjectivePoint.fromHex(chunks[3]);
  const canonical=bitcoin.script.compile([bitcoin.script.number.encode(locktime),chunks[1],chunks[2],chunks[3],chunks[4]]);if(!canonical.equals(redeem))fail('Noncanonical public gift script');
  const p=bitcoin.payments.p2sh({redeem:{output:redeem},network:activeBitcoinNetwork(bitcoin)});
  releases.push({network:ACTIVE_NETWORK_PROFILE.id,genesis:ACTIVE_NETWORK_PROFILE.genesis,txid,vout,date,locktime,redeemScriptHex:redeem.toString('hex'),scriptPubKeyHex:p.output.toString('hex'),publicKeyHex:chunks[3].toString('hex'),address:p.address,id:txid+':'+vout});
 }
 if(offset!==b.length)fail('Unexpected public gift metadata');
 if(raw!==null){const tx=bitcoin.Transaction.fromHex(raw);let total=0;for(const out of tx.outs){if(!Number.isSafeInteger(out.value)||out.value<0)fail('Invalid public transaction amount');total+=out.value;if(!Number.isSafeInteger(total)||total>2100000000000000)fail('Invalid public transaction total');}if(tx.getId()!==txid||tx.outs.length<count)fail('Public gift transaction mismatch');
  // Supported current gift profile: all CLTV/P2SH outputs are the initial gift.
  if(tx.outs.filter(o=>/^a914[0-9a-f]{40}87$/.test(o.script.toString('hex'))).length!==count)fail('Incomplete/ambiguous public gift schedule');
  releases.forEach(r=>{const o=tx.outs[r.vout];if(o.script.toString('hex')!==r.scriptPubKeyHex||!Number.isSafeInteger(o.value)||o.value<546)fail('Public gift funding differs');r.valueSats=o.value;r.rawTransactionHex=raw;});
 }
 return {network:ACTIVE_NETWORK_PROFILE.id,genesis:ACTIVE_NETWORK_PROFILE.genesis,txid,releases};
}

// Read-only public financial attribution; no signing or recovery dependency.
export function inspectRedemptionTransaction(raw,rows){
  const tx=bitcoin.Transaction.fromHex(raw),seen=new Set(),inputs=tx.ins.map(i=>({txid:Buffer.from(i.hash).reverse().toString('hex'),vout:i.index}));
  if(!inputs.length||inputs.some(i=>{const id=i.txid+':'+i.vout;if(seen.has(id))throw Error('Duplicate redemption input');seen.add(id);return false;}))throw Error('Invalid redemption inputs');
  const own=inputs.map(i=>rows.find(r=>r.txid===i.txid&&r.vout===i.vout));
  if(!tx.outs.length)throw Error('Redemption has no outputs');
  own.forEach((r,i)=>{if(!r)return;const redeem=Buffer.from(r.redeemScriptHex,'hex'),script=bitcoin.script.decompile(redeem),unlock=bitcoin.script.decompile(tx.ins[i].script);
   const funding=bitcoin.Transaction.fromHex(r.rawTransactionHex),previous=funding.outs[r.vout];if(funding.getId()!==r.txid||!previous||!Number.isSafeInteger(r.valueSats)||r.valueSats<=0||previous.value!==r.valueSats||!previous.script.equals(bitcoin.payments.p2sh({redeem:{output:redeem}}).output))throw Error('Redemption funding evidence differs');
   if(!script||script.length!==5||!Buffer.isBuffer(script[0])||bitcoin.script.number.decode(script[0],5,true)!==r.locktime||script[1]!==bitcoin.opcodes.OP_CHECKLOCKTIMEVERIFY||script[2]!==bitcoin.opcodes.OP_DROP||script[4]!==bitcoin.opcodes.OP_CHECKSIG||!Buffer.isBuffer(script[3])||!unlock||unlock.length!==2||!Buffer.isBuffer(unlock[0])||!Buffer.isBuffer(unlock[1])||!unlock[1].equals(redeem))throw Error('Redemption script differs');
   if(tx.locktime<r.locktime||tx.locktime<500000000||tx.ins[i].sequence===0xffffffff)throw Error('Redemption violates gift locktime');
   const decoded=bitcoin.script.signature.decode(unlock[0]),hash=tx.hashForSignature(i,redeem,decoded.hashType);if(!secp256k1.verify(decoded.signature,hash,script[3],{lowS:false}))throw Error('Redemption signature invalid');
  });
  if(own.some(r=>!r)||new Set(own.map(r=>r.txid)).size!==1)return {txid:tx.getId(),inputs,accountingAvailable:false,reason:'Transaction includes inputs outside this gift; fees and proceeds cannot be attributed safely.'};
  const grossSats=own.reduce((n,r)=>n+r.valueSats,0),netSats=tx.outs.reduce((n,o)=>n+o.value,0),feeSats=grossSats-netSats;
  if(!Number.isSafeInteger(grossSats)||!Number.isSafeInteger(netSats)||netSats<0||feeSats<0)throw Error('Invalid redemption accounting');
  return {txid:tx.getId(),inputs,accountingAvailable:true,grossSats,netSats,feeSats,outputs:tx.outs.map(o=>({valueSats:o.value,scriptPubKeyHex:o.script.toString('hex')}))};
 }
