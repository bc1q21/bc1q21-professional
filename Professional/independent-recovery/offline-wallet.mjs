// EMERGENCY OFFLINE NODE TOOL ONLY. Never import into hosted/browser code.
import {createHash,createHmac,pbkdf2Sync} from 'node:crypto';
import {Buffer} from 'buffer';import assert from 'node:assert/strict';
import bs58check from 'bs58check';import bitcoin from 'bitcoinjs-lib';
import {secp256k1} from '@noble/curves/secp256k1';
import {ENGLISH_WORDS} from './bip39-english.mjs';
import {ACTIVE_NETWORK_PROFILE} from '../network-profiles.mjs';
import {deriveRecoveryPublicKeys} from '../independent-recovery-profile.mjs';
import {prepareRecoveredClaim,finalizeRecoveredClaim,keyScript,canonical,digest} from '../lifecycle/public-model.mjs';
import {validateTip} from '../bitcoin-service-evidence.mjs';
const HARD=0x80000000,N=secp256k1.CURVE.n;
const sha=b=>createHash('sha256').update(b).digest();
const hash160=b=>createHash('ripemd160').update(sha(b)).digest();
const pub=n=>Buffer.from(secp256k1.getPublicKey(n.key,true));
const index=i=>{const b=Buffer.alloc(4);b.writeUInt32BE(i);return b;};
export function validateTwelveWords(phrase){
 if(typeof phrase!=='string'||phrase.length>256)throw Error('Invalid 12-word English phrase');
 const words=phrase.normalize('NFKD').trim().split(/\s+/);if(words.length!==12)throw Error('Invalid 12-word English phrase');
 const indices=words.map(w=>ENGLISH_WORDS.indexOf(w));if(indices.some(i=>i<0))throw Error('Invalid 12-word English phrase');
 const bits=indices.map(i=>i.toString(2).padStart(11,'0')).join('');
 const entropy=Buffer.from(bits.slice(0,128).match(/.{8}/g).map(x=>parseInt(x,2)));
 const expected=sha(entropy)[0]>>>4;entropy.fill(0);
 if(parseInt(bits.slice(128),2)!==expected)throw Error('Invalid 12-word English checksum');
 return words.join(' ');
}
export class OfflineGiftWallet {
 #root;#destroyed=false;
 constructor(phrase){
  const normalized=validateTwelveWords(phrase),seed=pbkdf2Sync(normalized.normalize('NFKD'),'mnemonic',2048,64,'sha512');
  const h=createHmac('sha512','Bitcoin seed').update(seed).digest();seed.fill(0);
  this.#root={key:Buffer.from(h.subarray(0,32)),chain:Buffer.from(h.subarray(32)),depth:0,parent:Buffer.alloc(4),index:0};h.fill(0);
  const scalar=BigInt('0x'+this.#root.key.toString('hex'));if(scalar===0n||scalar>=N){this.destroy();throw Error('Invalid BIP32 root');}
 }
 #node(path){
  if(this.#destroyed)throw Error('Offline wallet destroyed');
  if(!/^m(?:\/[0-9]+'?)*$/.test(path))throw Error('Invalid derivation path');
  let node={...this.#root,key:Buffer.from(this.#root.key),chain:Buffer.from(this.#root.chain)};
  try{for(const part of path.split('/').slice(1)){
   const hardened=part.endsWith("'"),child=Number(part.replace("'",''));if(!Number.isSafeInteger(child)||child<0||child>=HARD)throw Error('Invalid child index');
   const i=child+(hardened?HARD:0),parent=hash160(pub(node)).subarray(0,4);
   const h=createHmac('sha512',node.chain).update(Buffer.concat([hardened?Buffer.concat([Buffer.from([0]),node.key]):pub(node),index(i)])).digest();
   const tweak=BigInt('0x'+h.subarray(0,32).toString('hex')),scalar=(tweak+BigInt('0x'+node.key.toString('hex')))%N;
   if(tweak>=N||scalar===0n){h.fill(0);throw Error('Invalid BIP32 child; no silent path substitution');}
   const next={key:Buffer.from(scalar.toString(16).padStart(64,'0'),'hex'),chain:Buffer.from(h.subarray(32)),depth:node.depth+1,parent,index:i};
   h.fill(0);node.key.fill(0);node.chain.fill(0);node=next;
  }return node;}catch(error){node.key.fill(0);node.chain.fill(0);throw error;}
 }
 publicNode(path){
  const node=this.#node(path);try{
   const raw=Buffer.concat([Buffer.from('0488b21e','hex'),Buffer.from([node.depth]),node.parent,index(node.index),node.chain,pub(node)]);
   return {xpub:bs58check.encode(raw),publicKeyHex:pub(node).toString('hex'),chainCodeHex:node.chain.toString('hex')};
  }finally{node.key.fill(0);node.chain.fill(0);}
 }
 publicAccounts(){
  if(this.#destroyed)throw Error('Offline wallet destroyed');const fingerprint=hash160(pub(this.#root)).subarray(0,4).toString('hex');
  return {format:'professional-emergency-public-accounts-v1',network:ACTIVE_NETWORK_PROFILE.id,genesis:ACTIVE_NETWORK_PROFILE.genesis,
   accounts:ACTIVE_NETWORK_PROFILE.accountPaths.map(accountPath=>({accountPath,accountXpub:this.publicNode(accountPath).xpub,masterFingerprintHex:fingerprint}))};
 }
 reviewProposal(proposal){
  assert.equal(proposal?.format,'professional-emergency-proposal-v1');
  assert.equal(proposal.network,ACTIVE_NETWORK_PROFILE.id);assert.equal(proposal.genesis,ACTIVE_NETWORK_PROFILE.genesis);
  const account=this.publicAccounts().accounts.find(a=>canonical(a)===canonical(proposal.publicAccount));assert.ok(account,'Proposal is not for these recovery words');
  const tip=validateTip(proposal.tip),keys=deriveRecoveryPublicKeys(account,1);
  assert.ok(Array.isArray(proposal.request.releases)&&proposal.request.releases.length>0);
  for(const r of proposal.request.releases){const key=keys.recipient.find(k=>canonical(k)===canonical(r.key));assert.ok(key,'Unrelated release key');assert.ok(tip.mediantime>r.locktime,'Public MTP evidence does not establish maturity');}
  const rebuilt=prepareRecoveredClaim({...proposal.request,destinationScriptHex:keyScript(keys.destination)});
  assert.equal(canonical(rebuilt),canonical(proposal.request),'Proposed payout, fee or transaction changed');
  const review={requestDigest:digest(rebuilt),network:rebuilt.network,principalSats:rebuilt.principalSats,payoutSats:rebuilt.payoutSats,feeSats:rebuilt.feeSats,destinationAddress:bitcoin.address.fromOutputScript(Buffer.from(rebuilt.destinationScriptHex,'hex'),bitcoin.networks[ACTIVE_NETWORK_PROFILE.bitcoinNetwork]),destinationScriptHex:rebuilt.destinationScriptHex,locktime:Math.max(...rebuilt.releases.map(r=>r.locktime)),publicEvidenceMtp:tip.mediantime,releases:rebuilt.releases.map(r=>({date:r.date,valueSats:r.valueSats,txid:rebuilt.creatorTxid,vout:r.vout}))};
  return {rebuilt,review};
 }
 signProposal(proposal,confirm){
  const {rebuilt,review}=this.reviewProposal(proposal),account=proposal.publicAccount;
  assert.equal(typeof confirm,'function');assert.equal(confirm(review),true,'Explicit offline signing approval required');
  const psbt=bitcoin.Psbt.fromBase64(rebuilt.unsignedPsbtBase64);
  try{rebuilt.releases.forEach((r,i)=>{const node=this.#node(r.key.path);try{assert.equal(pub(node).toString('hex'),r.key.publicKeyHex);psbt.signInput(i,{publicKey:pub(node),sign:hash=>Buffer.from(secp256k1.sign(hash,node.key,{lowS:true,prehash:false}).toCompactRawBytes())});}finally{node.key.fill(0);node.chain.fill(0);}});
   const signedPsbtBase64=psbt.toBase64(),final=finalizeRecoveredClaim(rebuilt,signedPsbtBase64);
   return {format:'professional-emergency-signed-v1',network:rebuilt.network,genesis:rebuilt.genesis,publicAccount:account,request:rebuilt,signedPsbtBase64,...final};
  }finally{ /* No private key is exported; JS VM/OS memory cannot be guaranteed erased. */ }
 }
 destroy(){if(this.#root){this.#root.key.fill(0);this.#root.chain.fill(0);}this.#destroyed=true;}
}
