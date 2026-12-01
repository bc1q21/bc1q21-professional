// Actual source and committed browser artifacts; synthetic public data, no live Bitcoin.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
import {ACTIVE_NETWORK_PROFILE,ACTIVE_NETWORK,ACTIVE_GENESIS,NETWORK_PROFILES,PRIVATE_MAINNET_BETA,requireHostedTransactionNetwork,assertNetworkIdentity,assertRecordNetwork,assertAccountPath,assertActiveEngine} from './network-profiles.mjs';
import {currentServiceRecord,verifyAddressServiceRecord} from './service-destination.mjs';
import {transactionNetwork} from './browser-transaction-network.mjs';
import {feeDecision,validateFeeRates} from './bitcoin-fees.mjs';
import {prepareClaim,finalizeClaim,prepareRecoveredClaim,finalizeRecoveredClaim} from './lifecycle/public-model.mjs';
const wrong={network:'regtest',genesis:NETWORK_PROFILES.regtest.genesis};
const globals=()=>({console,TextEncoder,TextDecoder,URL,navigator:{language:'en-US'},setTimeout,clearTimeout,AbortController,AbortSignal,queueMicrotask});
test('actual release selects Mainnet and explicitly enables its hosted transaction gate',()=>{
 assert.equal(ACTIVE_NETWORK_PROFILE,NETWORK_PROFILES.mainnet);assert.equal(ACTIVE_NETWORK,'mainnet');
 assert.equal(ACTIVE_GENESIS,'000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f');
 assert.equal(PRIVATE_MAINNET_BETA.enabled,true);requireHostedTransactionNetwork();
 assert.equal(PRIVATE_MAINNET_BETA.preferredService,'https://blockstream.info/api');
});
test('actual Mainnet rejects legacy, missing genesis, Regtest and substituted account/engine contexts',()=>{
 for(const r of [{},wrong,{network:'mainnet'},{network:'mainnet',genesis:wrong.genesis}]){
  assert.throws(()=>assertNetworkIdentity(r));assert.throws(()=>assertRecordNetwork(r,{legacyRegtest:true}));
 }
 assert.throws(()=>assertNetworkIdentity({network:'mainnet'},NETWORK_PROFILES.mainnet,{requireGenesis:false}));
 assert.equal(assertAccountPath("m/84'/0'/0'"),"m/84'/0'/0'");
 for(const p of ["m/84'/1'/0'","m/84'/0'/1'"])assert.throws(()=>assertAccountPath(p));
 assert.throws(()=>assertActiveEngine({GENESIS:wrong.genesis,networkProfile:NETWORK_PROFILES.regtest}));
 for(const fn of [prepareClaim,finalizeClaim,prepareRecoveredClaim,finalizeRecoveredClaim])assert.throws(()=>fn(wrong,'invalid'),/network/);
});
test('actual Mainnet service policy selects only the approved address and exact bound script',()=>{
 const r=currentServiceRecord();assert.equal(r.address,'bc1qvqajk78h2tqvajyzy8ffgd3p7a693gem9gvk2x');
 assert.equal(verifyAddressServiceRecord(r),r.scriptPubKeyHex);assert.throws(()=>verifyAddressServiceRecord({...r,address:r.address+'x'}));
 assert.throws(()=>verifyAddressServiceRecord({...r,scriptPubKeyHex:'00'}));
});
test('actual Mainnet fractional fees normalize safely; stale/unavailable/wrong-provider quotes fail closed',()=>{
 const source=PRIVATE_MAINNET_BETA.preferredService,estimate=validateFeeRates({'6':0.13,'12':0.124});
 assert.deepEqual(estimate,{success:true,normal:{sat_vb:2},low_priority:{sat_vb:1}});
 const q={network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,source,observedAt:100000,status:'fresh',estimate};
 assert.equal(feeDecision(q,{source,now:100000}).rate,2);
 for(const p of [{observedAt:0},{status:'unavailable'},{source:'https://other.invalid'},wrong])assert.throws(()=>feeDecision({...q,...p},{source,now:100000}));
});
test('actual Mainnet transport rejects Regtest service identity and mismatched state without POST',async()=>{
 const calls=[],network=transactionNetwork({url:'https://synthetic.invalid',engine:{GENESIS:ACTIVE_GENESIS,networkProfile:ACTIVE_NETWORK_PROFILE},applicationOrigin:'https://app.invalid',fetcher:async(u,o)=>{calls.push(o.method);return new Response(wrong.genesis);}});
 await assert.rejects(()=>network.tip(),/genesis/);
 await assert.rejects(()=>network.submit({raw:'00',state:wrong,revalidate:()=>assert.fail('must not authorize')}),/network/);
 assert(calls.every(x=>x==='GET'));
});
test('actual rebuilt creator bundle selects Mainnet, derives bc1q, and rejects Regtest accounts',()=>{
 const c=globals();c.self=c;c.window=c;
 vm.runInNewContext(readFileSync(new URL('./browser-integration/creator-browser.bundle.js',import.meta.url),'utf8'),c);
 const e=c.bc1q21CreatorEngine;assert.equal(e.GENESIS,ACTIVE_GENESIS);assert.equal(e.networkProfile.id,'mainnet');assertActiveEngine(e);
 const key={publicKeyHex:'0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798'};assert.match(e.address(key),/^bc1q/);
 assert.throws(()=>e.deriveRecoveryPublicKeys({accountPath:"m/84'/1'/0'",accountXpub:'invalid'},1));
});
test('actual rebuilt discovery worker rejects missing genesis and Regtest before discovery',()=>{
 let posted;const c={...globals(),postMessage:x=>posted=x};c.self=c;
 vm.runInNewContext(readFileSync(new URL('./browser-integration/beneficiary-discovery.worker.js',import.meta.url),'utf8'),c);
 for(const data of [wrong,{network:'mainnet'},{network:'mainnet',genesis:wrong.genesis}]){c.onmessage({data});assert.match(posted.error,/network/);assert.equal(posted.result,undefined);}
});
