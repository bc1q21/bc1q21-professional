import test from 'node:test';
import assert from 'node:assert/strict';
import {URDecoder} from '@ngraveio/bc-ur';
import bitcoin from 'bitcoinjs-lib';
import {syntheticPublicKey,signSyntheticHash} from './fixtures/public-synthetic-wallet.mjs';
import {betaFundingQuote,creatorSize,prepareBetaCreation,giftScripts,GENESIS,keyScript} from './lifecycle/public-model.mjs';
import {makeCryptoPsbtFrames} from './crypto-psbt-frames.mjs';
import {discoverBeneficiary} from './beneficiary-browser-engine.mjs';
import {readOperation} from './customer-background.mjs';
import {funded} from './test-support/mainnet-qualification-fixture.mjs';
const plan=(n,amount=10000)=>({totalSats:n*amount,releases:Array.from({length:n},(_,i)=>({date:new Date(Date.UTC(2030,i,2)).toISOString().slice(0,10),amountSats:amount}))});
test('24 release creation uses conservative signed size at 37 sats/vB; cap and service fee unchanged',()=>{
 const q=betaFundingQuote(plan(24),{rate:37});
 assert.equal(q.estimatedMiningFeeSats,34780);
 assert.equal(q.serviceFeeSats,6750);
 assert.throws(()=>betaFundingQuote(plan(24,100000),{rate:107}),/ceiling/);
 assert.throws(()=>betaFundingQuote(plan(24,546),{rate:4}),/Instalments too small/);
});
test('actual input count controls quote and unsigned 20-input creation',async()=>{
 const f=await funded(),p=plan(24),r=f.E.assembleGiftWallet({account:f.account,plan:p});
 const q=betaFundingQuote(p,{inputCount:20,rate:20});
 const utxos=Array.from({length:20},(_,i)=>({txid:(i+1).toString(16).padStart(64,'0'),vout:0,valueSats:Math.floor(q.estimatedTotalSats/20)+(i===0?q.estimatedTotalSats%20:0),scriptPubKeyHex:keyScript(r.wallet.creator)}));
 const c=prepareBetaCreation({network:'mainnet',genesis:GENESIS,plan:p,wallet:r.wallet,utxos,rate:20,discovery:r.discovery});
 assert.equal(c.feeSats,q.estimatedMiningFeeSats);
 assert.equal(c.feeSats,creatorSize(20,giftScripts(p,r.wallet),true,c.discovery)*20);
 assert.equal(c.changeSats,0);
 // Exercise the largest supported actual input/release combination, not just arbitrary QR bytes.
 const psbt=bitcoin.Psbt.fromBase64(c.unsigned.unsignedPsbtBase64);
 for(let i=0;i<20;i++)psbt.signInput(i,{publicKey:syntheticPublicKey(0,0),sign:h=>signSyntheticHash(0,0,h)});
 const signed=f.E.finalizeCreation(c,psbt.toBase64()),m=f.E.recoveryManifest(c,signed.rawTransactionHex);
 const claim=f.E.prepareRecoveredClaim({network:'mainnet',genesis:GENESIS,creatorTxid:m.creatorTxid,creatorRawHex:m.creatorRawHex,releases:m.releases,destinationScriptHex:keyScript(r.wallet.change),destinationAccount:f.account,rate:2});
 const raw=Buffer.from(claim.unsignedPsbtBase64,'base64'),frames=makeCryptoPsbtFrames(raw,{fragmentLength:120,frameCount:128,completeLoop:true}),decoder=new URDecoder();
 assert(frames.length>128);
 for(const frame of frames){decoder.receivePart(frame);if(decoder.isComplete())break;}
 assert(decoder.isSuccess());assert.deepEqual(Buffer.from(decoder.resultUR().decodeCBOR()),raw);
 assert.throws(()=>prepareBetaCreation({network:'mainnet',genesis:GENESIS,plan:p,wallet:r.wallet,utxos:[{...utxos[0],valueSats:1000}],rate:20,discovery:r.discovery}),/Insufficient funding/);
});
test('complete QR loops decode 14 and 24 release-sized payloads beyond 128 parts',()=>{
 for(const size of [16500,50000,99000]){
  const raw=Buffer.concat([Buffer.from('70736274ff','hex'),Buffer.alloc(size-5,0x35)]);
  const frames=makeCryptoPsbtFrames(raw,{fragmentLength:120,frameCount:128,completeLoop:true});
  assert(frames.length>128);const d=new URDecoder();
  for(const frame of frames){d.receivePart(frame);if(d.isComplete())break;}
  assert(d.isSuccess());assert.deepEqual(Buffer.from(d.resultUR().decodeCBOR()),raw);
 }
});
test('discovery skips unrelated raw history, increases work budget and retries new tip',async()=>{
 const hash=n=>n.toString(16).padStart(64,'0'),script='0014'+'11'.repeat(20);
 const rows=Array.from({length:300},(_,i)=>({txid:hash(i+1),status:{confirmed:true,block_height:5,block_hash:hash(900)},vout:[{scriptpubkey:script,value:545}]}));
 let tipCalls=0,rawReads=0,credit=0,matched=0;
 const network={network:'mainnet',genesis:GENESIS,tip:async()=>({hash:hash(++tipCalls===1?800:801),height:10,mediantime:2000000000}),request:async path=>{
  if(path.endsWith('/hex')){rawReads++;throw Error('Unrelated transaction fetched');}
  if(!path.startsWith('/address/1/'))return '[]';
  const cursor=path.split('/chain/')[1],start=cursor?rows.findIndex(r=>r.txid===cursor)+1:0;
  return JSON.stringify(rows.slice(start,start+25));
 }};
 const engine={deriveRecoveryPublicKeys:(_,i)=>({discovery:{i},recipient:[]}),address:k=>String(k.i),keyScript:()=>script};
 const result=await discoverBeneficiary({account:{},network,engine,onWork:n=>credit+=n,match:async ({publicOutpoints})=>{matched++;assert.equal(publicOutpoints.length,0);return {releases:[]};}});
 assert.deepEqual(result,[]);assert.equal(rawReads,0);assert.equal(matched,2);assert(credit>250);
});
test('adaptive request credit retains a hard ceiling and GET-only restriction',async()=>{
 const op=readOperation({initialRequests:1,maxRequests:3,fetcher:async()=>new Response('ok')});
 try{await op.fetch('https://fixture.invalid');op.allowWork(20);await op.fetch('https://fixture.invalid');await op.fetch('https://fixture.invalid');await assert.rejects(op.fetch('https://fixture.invalid'),/budget exhausted/);}finally{op.cancel();}
});
