// Offline synthetic qualification. No live funds, services, secrets or hardware evidence.
import test from 'node:test';
import assert from 'node:assert/strict';
import bitcoin from 'bitcoinjs-lib';
import {NETWORK_PROFILES,ACTIVE_NETWORK_PROFILE,networkProfile,assertNetworkIdentity,assertAccountPath,assertRecordNetwork,assertActiveEngine} from './network-profiles.mjs';
import {GENESIS,network,digest,keyScript,prepareBetaCreation,publicWallet,recoveryManifest,validateRecovery,prepareRecoveredClaim,finalizeRecoveredClaim,prepareClaim,finalizeClaim} from './lifecycle/public-model.mjs';
import {deriveRecoveryPublicKeys,validateDiscoveryIntent} from './independent-recovery-profile.mjs';
import {CREATOR_SERVICE_POLICY} from './creator-service-policy.mjs';
import {accountProofChallenge,verifyAccountProof,approvedServiceKey} from './creator-wallet-setup.mjs';
import {buildUnsignedFundedDistributionPsbt} from './unsigned-funded-distribution-psbt.mjs';
import {verifySignedFundedDistributionPsbt} from './verify-signed-funded-distribution.mjs';
import {verifyJadeRequest} from './lifecycle/jade-signed-return.mjs';
import {inspectIndependentFunding} from './creator-independent-service.mjs';
import {transactionNetwork} from './browser-transaction-network.mjs';
import {matchPublicOutputs} from './recovery-proof/public-discovery.mjs';
import {createPublicPlan} from './public-date-planner.mjs';
import {PUBLIC_SYNTHETIC_ACCOUNT} from './fixtures/public-synthetic-wallet.mjs';
const main=NETWORK_PROFILES.mainnet,reg=NETWORK_PROFILES.regtest;
const identity=p=>({network:p.id,genesis:p.genesis});
function fixture(){
 const a=PUBLIC_SYNTHETIC_ACCOUNT,account={accountXpub:a.xpub,accountPath:a.origin,masterFingerprintHex:a.fingerprint};
 const keys=deriveRecoveryPublicKeys(account,1),plan=createPublicPlan({btc:'0.00030000',count:3,period:'monthly',start:'2030-01-02'});
 const wallet={format:'professional-regtest-public-wallet-v1',...identity(reg),creator:keys.funding,change:keys.destination,recipient:keys.recipient.slice(0,3),service:CREATOR_SERVICE_POLICY.key};
 const funding=new bitcoin.Transaction();funding.addInput(Buffer.alloc(32,17),0);funding.addOutput(Buffer.from(keyScript(keys.funding),'hex'),100000);
 const u={txid:funding.getId(),vout:0,valueSats:100000,scriptPubKeyHex:keyScript(keys.funding),fundingTxHex:funding.toHex()};
 const creation=prepareBetaCreation({plan,wallet,utxos:[u],discovery:{publicAccount:account,index:1}}),raw=bitcoin.Psbt.fromBase64(creation.unsigned.unsignedPsbtBase64).data.globalMap.unsignedTx.toBuffer().toString('hex');
 const manifest=recoveryManifest(creation,raw);const {vout,...g}=manifest.releases[0];const release={...g,vout,txid:manifest.creatorTxid,rawTransactionHex:raw};
 const claim=prepareRecoveredClaim({creatorTxid:manifest.creatorTxid,creatorRawHex:raw,releases:[release],destinationScriptHex:keyScript(keys.destination)});
 return {account,keys,plan,wallet,u,creation,raw,manifest,release,claim};
}
test('profiles are exact immutable identities; Mainnet metadata cannot change pinned Regtest application',()=>{
 assert.equal(ACTIVE_NETWORK_PROFILE,reg);assert.equal(GENESIS,reg.genesis);assert.equal(network,bitcoin.networks.regtest);
 assert.equal(main.genesis,'000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f');
 assert.equal(networkProfile('mainnet'),main);assert.throws(()=>networkProfile('testnet'));assert.throws(()=>networkProfile('__proto__'));
 assert.throws(()=>{main.id='regtest'});assert.throws(()=>main.accountPaths.push("m/84'/1'/0'"));
 assert.throws(()=>assertNetworkIdentity(identity(main),{...main}));assert.equal(ACTIVE_NETWORK_PROFILE,reg);
});
test('both profiles accept only matching name plus genesis, not address-prefix assumptions',()=>{
 for(const p of [reg,main]){assert.equal(assertNetworkIdentity(identity(p),p),p);for(const wrong of [{network:p.id},{genesis:p.genesis},{network:p.id,genesis:'00'.repeat(32)},{network:p===reg?'mainnet':'regtest',genesis:p.genesis}])assert.throws(()=>assertNetworkIdentity(wrong,p));}
});
test('Mainnet permits account-zero coin type 0; Regtest preserves both accepted legacy origins',()=>{
 for(const path of reg.accountPaths)assert.equal(assertAccountPath(path,reg),path);
 assert.equal(assertAccountPath("m/84'/0'/0'",main),"m/84'/0'/0'");
 for(const path of ["m/84'/1'/0'","m/84'/0'/1'","m/49'/0'/0'"])assert.throws(()=>assertAccountPath(path,main));
});
test('legacy envelope exception is explicit Regtest only; wrong or partial identities are rejected',()=>{
 assert.throws(()=>assertRecordNetwork({}));assert.equal(assertRecordNetwork({},{legacyRegtest:true}),reg);
 assert.throws(()=>assertRecordNetwork(identity(main),{legacyRegtest:true}));assert.throws(()=>assertRecordNetwork({genesis:reg.genesis},{legacyRegtest:true}));
 assert.throws(()=>assertRecordNetwork({network:'regtest',genesis:main.genesis},{legacyRegtest:true}));
});
test('wallet, service policy, intent, unsigned and signed-return boundaries reject relabelled Mainnet',()=>{
 const f=fixture();assert.deepEqual(publicWallet(f.wallet),f.wallet);approvedServiceKey(CREATOR_SERVICE_POLICY);
 assert.throws(()=>publicWallet({...f.wallet,...identity(main)}));assert.throws(()=>approvedServiceKey({...CREATOR_SERVICE_POLICY,...identity(main)}));
 assert.throws(()=>buildUnsignedFundedDistributionPsbt({...f.creation.intent,network:'mainnet'},f.keys.funding));
 assert.throws(()=>buildUnsignedFundedDistributionPsbt({...f.creation.intent,genesis:main.genesis},f.keys.funding));
 assert.throws(()=>validateDiscoveryIntent({...f.creation.intent,network:'mainnet'}));
 assert.throws(()=>verifySignedFundedDistributionPsbt({...f.creation.unsigned,network:'mainnet'},'invalid'),/network/);
});
test('Jade request rejects wrong network even when an attacker recomputes its commitment',()=>{
 const f=fixture(),body={format:'professional-offline-signing-request-v1',...identity(reg),revision:1,...f.creation};
 const request={...body,requestDigest:digest(body)};assert.equal(verifyJadeRequest(request,request.requestDigest).kind,'create');
 for(const bad of [{...body,network:'mainnet'},{...body,genesis:main.genesis}]){const r={...bad,requestDigest:digest(bad)};assert.throws(()=>verifyJadeRequest(r,r.requestDigest),/network/);}
});
test('identity proof binds network/genesis and cannot be rebound by changing its public fields',()=>{
 const f=fixture(),challenge=accountProofChallenge({account:f.account,planDigest:digest(f.plan),role:'creator',utxo:f.u,challengeId:'11111111-1111-4111-8111-111111111111'});
 assert.equal(challenge.network,'regtest');assert.equal(challenge.genesis,GENESIS);assert.equal(challenge.broadcastAuthorized,false);
 assert.throws(()=>verifyAccountProof({...challenge,...identity(main)},'invalid',{account:f.account,planDigest:digest(f.plan),role:'creator'}),/network/);
});
test('recovery envelopes reject rehashed wrong-network records while historical v2 remains valid',()=>{
 const f=fixture();assert.equal(validateRecovery(f.manifest,f.manifest.digest).network,'regtest');
 for(const patch of [{network:'mainnet'},{genesis:main.genesis}]){const {digest:old,...body}=f.manifest;Object.assign(body,patch);const d=digest(body);assert.throws(()=>validateRecovery({...body,digest:d},d),/network/);}
});
test('new recovered claims bind network; legacy Regtest bytes remain equal, wrong-network finalization rejected',()=>{
 const f=fixture();assert.equal(f.claim.network,'regtest');assert.equal(f.claim.genesis,GENESIS);
 const {network:n,genesis:g,...legacy}=f.claim;assert.equal(prepareRecoveredClaim(legacy).unsignedPsbtBase64,f.claim.unsignedPsbtBase64);
 assert.throws(()=>prepareRecoveredClaim({...f.claim,...identity(main)}),/network/);
 assert.throws(()=>finalizeRecoveredClaim({...f.claim,genesis:main.genesis},'invalid'),/network/);
 assert.throws(()=>prepareRecoveredClaim({...f.claim,releases:[{...f.release,...identity(main)}]}),/network/);
});
test('worker matching rejects wrong-network envelopes before expensive script discovery',()=>{
 const f=fixture();assert.throws(()=>matchPublicOutputs({publicAccount:f.account,publicOutpoints:[],...identity(main)}),/network/);
 assert.throws(()=>matchPublicOutputs({publicAccount:f.account,publicOutpoints:[{...identity(main)}],...identity(reg)}),/network/);
 const legacy=matchPublicOutputs({publicAccount:f.account,publicOutpoints:[]});assert.deepEqual(legacy.releases,[]);
});
test('engine substitution cannot route the pinned application to a Mainnet engine',()=>{
 assertActiveEngine({GENESIS,networkProfile:reg});assertActiveEngine({GENESIS,networkProfile:JSON.parse(JSON.stringify(reg))});assert.throws(()=>assertActiveEngine({GENESIS:main.genesis,networkProfile:main}));assert.throws(()=>assertActiveEngine({GENESIS,networkProfile:main}));
});
test('funding and broadcast reject a Mainnet service genesis without POST or authorization effects',async()=>{
 const f=fixture(),calls=[],fetcher=async(url,options)=>{calls.push({url,method:options.method});return {ok:true,text:async()=>main.genesis};};
 const engine={GENESIS,networkProfile:reg,address:()=> 'synthetic',keyScript:()=> '00',decodeTransaction:()=>({txid:'aa'.repeat(32)})};
 await assert.rejects(inspectIndependentFunding({url:'https://independent.invalid',wallet:f.wallet,engine,applicationOrigin:'https://app.invalid',fetcher}),/Bitcoin network\/genesis mismatch/);
 const net=transactionNetwork({url:'https://independent.invalid',engine,applicationOrigin:'https://app.invalid',fetcher});const state={};
 await assert.rejects(net.submit({raw:'00',state,revalidate:()=>assert.fail('must not revalidate')}),/genesis/);
 assert.equal(state.attempted,undefined);assert(calls.every(c=>c.method==='GET'));assert(calls.every(c=>c.url.endsWith('/block-height/0')));
 await assert.rejects(net.submit({raw:'00',state:identity(main),revalidate:()=>{}}),/network/);
});

test('constructors reject supplied wrong-network context instead of silently discarding it',()=>{
 const f=fixture();
 assert.throws(()=>prepareBetaCreation({plan:f.plan,wallet:f.wallet,utxos:[f.u],discovery:{publicAccount:f.account,index:1},...identity(main)}),/network/);
 assert.throws(()=>recoveryManifest({...f.creation,...identity(main)},f.raw),/network/);
 assert.throws(()=>accountProofChallenge({account:f.account,planDigest:digest(f.plan),role:'creator',utxo:f.u,challengeId:'11111111-1111-4111-8111-111111111111',...identity(main)}),/network/);
});

test('rebuilt browser bundle matches accepted synthetic Regtest snapshot and rejects cross-network worker messages',async()=>{
 const {readFileSync}=await import('node:fs'),vm=await import('node:vm');
 const newCode=readFileSync(new URL('./browser-integration/creator-browser.bundle.js',import.meta.url),'utf8');
 const globals=()=>({console,TextEncoder,TextDecoder,URL,navigator:{language:'en-US'},setTimeout,clearTimeout,AbortController,AbortSignal,queueMicrotask});
 function load(code){const c=globals();c.self=c;c.window=c;vm.runInNewContext(code,c);return c.bc1q21CreatorEngine;}
 const after=load(newCode),f=fixture(),args={plan:f.plan,wallet:f.wallet,utxos:[f.u],discovery:{publicAccount:f.account,index:1}};
 // This public synthetic snapshot was independently matched to the accepted 92d5ad2 bundle.
 // Keep default tests usable without a .git directory or historical Git objects.
 const rebuilt=after.prepareBetaCreation(args);
 assert.equal(after.digest(rebuilt),'86444b6a0df2da79984ac41697d8b7f3aba0984109d524bff185561ef8c48fb3');
 assert.equal(rebuilt.unsigned.psbtSha256,'c5f4af37d90ecd1a2a18155cd7abc06c8f091bfabb518457a04ebdcfa13facb7');
 assertActiveEngine(after);assert.equal(after.networkProfile.id,'regtest');
 let posted;const self={...globals(),postMessage:value=>{posted=value;}};self.self=self;
 vm.runInNewContext(readFileSync(new URL('./browser-integration/beneficiary-discovery.worker.js',import.meta.url),'utf8'),self);
 self.onmessage({data:{...identity(main),publicAccount:f.account,publicOutpoints:[]}});assert.match(posted.error,/network/);
 self.onmessage({data:{...identity(reg),publicAccount:f.account,publicOutpoints:[]}});assert.equal(posted.error,undefined);assert.equal(posted.result.releases.length,0);
});

test('public transport rejects submission options and cannot bypass guarded submission',async()=>{
 const calls=[],engine={GENESIS,decodeTransaction:()=>({txid:'aa'.repeat(32)})};
 const net=transactionNetwork({url:'https://independent.invalid',engine,applicationOrigin:'https://app.invalid',fetcher:async(url,o)=>{calls.push(o);return {ok:true,text:async()=>main.genesis};}});
 for(const options of [{raw:'00'},{method:'POST'},{body:'00'},{raw:undefined}])await assert.rejects(net.request('/tx',options),/Read-only/);
 assert.equal(calls.length,0);
 await net.request('/tx');assert.equal(calls[0].method,'GET');assert.equal(calls[0].body,undefined);
 await assert.rejects(net.submit({raw:'00',state:{},revalidate:()=>assert.fail('wrong genesis must stop first')}),/genesis/);
 assert(calls.every(c=>c.method==='GET'));
});
test('manifest claim boundaries validate context while preserving historical unsigned bytes',()=>{
 const f=fixture(),options={manifest:f.manifest,releaseNumbers:[1],destinationScriptHex:keyScript(f.keys.destination)};
 const legacy=prepareClaim(options),explicit=prepareClaim({...options,...identity(reg)});
 assert.deepEqual(explicit,legacy);assert.equal(legacy.unsignedPsbtBase64,f.claim.unsignedPsbtBase64);
 for(const patch of [identity(main),{network:'regtest',genesis:main.genesis},{genesis:reg.genesis}]){
  assert.throws(()=>prepareClaim({...options,...patch}),/network/);
  assert.throws(()=>finalizeClaim({...legacy,...patch},'invalid'),/network/);
 }
 assert.throws(()=>finalizeClaim(legacy,'invalid'),e=>!e.message.includes('network/genesis'));
 assert.throws(()=>finalizeClaim({...legacy,...identity(reg)},'invalid'),e=>!e.message.includes('network/genesis'));
});
test('Mainnet genesis cannot be opted out of by profile policy callers',()=>{
 assert.equal(assertNetworkIdentity({network:'regtest'},reg,{requireGenesis:false}),reg);
 assert.throws(()=>assertNetworkIdentity({network:'mainnet'},main,{requireGenesis:false}),/genesis/);
 assert.throws(()=>assertNetworkIdentity({network:'mainnet',genesis:reg.genesis},main,{requireGenesis:false}),/genesis/);
 assert.equal(assertNetworkIdentity(identity(main),main,{requireGenesis:false}),main);
});
