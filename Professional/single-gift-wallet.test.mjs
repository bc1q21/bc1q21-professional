// Public, deterministic offline fixtures only; no hardware or Bitcoin operations.
import test from 'node:test';import assert from 'node:assert/strict';
import bitcoin from 'bitcoinjs-lib';
import {PUBLIC_SYNTHETIC_ACCOUNT} from './fixtures/public-synthetic-wallet.mjs';
import {assembleGiftWallet,verifyGiftWallet,giftReceivingDetails,acknowledgeGiftAddress,requireGiftAddressAcknowledgement} from './creator-wallet-setup.mjs';
import {prepareBetaCreation,keyScript,GENESIS,digest} from './lifecycle/public-model.mjs';
import {createPublicPlan} from './public-date-planner.mjs';
import {inspectIndependentFunding} from './creator-independent-service.mjs';
const account={accountXpub:PUBLIC_SYNTHETIC_ACCOUNT.xpub,accountPath:PUBLIC_SYNTHETIC_ACCOUNT.origin,masterFingerprintHex:PUBLIC_SYNTHETIC_ACCOUNT.fingerprint};
const plan=createPublicPlan({btc:'0.00030000',count:3,period:'monthly',start:'2030-01-02'});
const connect=()=>assembleGiftWallet({account,plan});
test('one gift account connects without funds, identity PSBT, a second account or ownership claims',()=>{
 const r=connect();assert.equal(r.setupMode,'SINGLE_GIFT_ACCOUNT');assert.deepEqual(r.discovery.publicAccount,account);assert.equal(r.discovery.index,1);
 assert.equal(r.wallet.creator.path,account.accountPath+'/0/0');assert.equal(r.wallet.change.path,account.accountPath+'/0/1');
 r.wallet.recipient.forEach((k,i)=>assert.equal(k.path,account.accountPath+'/1/'+i));
 assert.equal(r.cryptographicPossessionVerified,undefined);assert.equal(r.creatorProof,undefined);assert.equal(r.addressAcknowledgement,undefined);
 assert.throws(()=>requireGiftAddressAcknowledgement(r,plan),/acknowledgement/);
});
test('address acknowledgement is affirmative and bound to exact network, account, script and address',()=>{
 const r=connect(),d=giftReceivingDetails(r,plan);
 assert.equal(bitcoin.address.toOutputScript(d.address,bitcoin.networks.regtest).toString('hex'),d.scriptPubKeyHex);
 assert.equal(bitcoin.address.toOutputScript(d.jadeAddress,bitcoin.networks.testnet).toString('hex'),d.scriptPubKeyHex);
 for(const patch of [{checked:false},{address:d.jadeAddress},{jadeAddress:d.address}])assert.throws(()=>acknowledgeGiftAddress(r,plan,{checked:true,...d,...patch}));
 const verified=acknowledgeGiftAddress(r,plan,{checked:true,...d});assert.equal(requireGiftAddressAcknowledgement(verified,plan),verified);
 assert.equal(verified.addressAcknowledgement.kind,'USER_REPORTED_JADE_ADDRESS_CHECK');
 for(const patch of [{network:'mainnet'},{accountIdentity:'00'.repeat(32)},{path:account.accountPath+'/0/1'},{address:'invalid'}])assert.throws(()=>requireGiftAddressAcknowledgement({...verified,addressAcknowledgement:{...verified.addressAcknowledgement,...patch}},plan));
});
test('single-gift registration rejects substituted accounts, mixed roles, changed service and forged legacy setup',()=>{
 const r=connect();
 for(const modify of [x=>x.account.masterFingerprintHex='00000000',x=>x.wallet.change.path=account.accountPath+'/0/2',x=>x.wallet.recipient[0]=x.wallet.change,x=>x.wallet.service=x.wallet.creator,x=>x.discovery.publicAccount.masterFingerprintHex='00000001',x=>x.network='mainnet',x=>x.setupMode='LOCAL_ACCOUNT_PROOFS']){
  const altered=structuredClone(r);modify(altered);assert.throws(()=>verifyGiftWallet(altered,plan));
 }
 assert.throws(()=>assembleGiftWallet({account:{...account,privateKey:'prohibited-test-field'},plan}));
});
function funding(value=100000){const r=connect(),tx=new bitcoin.Transaction();tx.addInput(Buffer.alloc(32,17),0);tx.addOutput(Buffer.from(keyScript(r.wallet.creator),'hex'),value);return {r,tx};}
test('equivalent valid inputs preserve accepted Regtest creation bytes and change ownership',()=>{
 const {r,tx}=funding(),u={txid:tx.getId(),vout:0,valueSats:100000,scriptPubKeyHex:keyScript(r.wallet.creator),fundingTxHex:tx.toHex()};
 const p=prepareBetaCreation({plan,wallet:r.wallet,utxos:[u],discovery:r.discovery});
 assert.equal(digest(p),'86444b6a0df2da79984ac41697d8b7f3aba0984109d524bff185561ef8c48fb3');
 assert.equal(p.unsigned.psbtSha256,'c5f4af37d90ecd1a2a18155cd7abc06c8f091bfabb518457a04ebdcfa13facb7');
 assert.equal(p.intent.change.scriptPubKeyHex,keyScript(r.wallet.change));
});
test('Wallet A is only an external funding input; no artificial 3046-sat threshold bypasses actual funding checks',async()=>{
 const {r,tx}=funding(1000),tip='ab'.repeat(32),flags={confirmed:true,spent:false},calls=[];
 const engine={GENESIS,address:()=>giftReceivingDetails(r,plan).address,keyScript,decodeTransaction:raw=>{const t=bitcoin.Transaction.fromHex(raw);return {txid:t.getId(),outputs:t.outs.map(o=>({scriptPubKeyHex:o.script.toString('hex'),valueSats:o.value}))};}};
 const fetcher=async(url,o)=>{calls.push([url,o.method]);const p=new URL(url).pathname;let body;
 if(p==='/block-height/0')body=GENESIS;else if(p==='/blocks/tip/hash')body=tip;else if(p==='/block/'+tip)body=JSON.stringify({id:tip,height:10});
 else if(p.includes('/address/'))body=JSON.stringify([{txid:tx.getId(),vout:0,value:1000,status:{confirmed:flags.confirmed}}]);
 else if(p.endsWith('/hex'))body=tx.toHex();else if(p.endsWith('/outspends'))body=JSON.stringify([{spent:flags.spent}]);else if(p.endsWith('/status'))body=JSON.stringify(p.startsWith('/block/')?{in_best_chain:true}:{confirmed:true,block_height:9,block_hash:tip});else throw Error('Unexpected request');
 return {ok:true,text:async()=>body};};
 const args={url:'https://synthetic.invalid',wallet:r.wallet,engine,applicationOrigin:'https://app.invalid',fetcher,includeFees:false};
 const observed=await inspectIndependentFunding(args);assert.equal(observed.utxos[0].valueSats,1000);
 assert.throws(()=>prepareBetaCreation({plan,wallet:r.wallet,utxos:observed.utxos,discovery:r.discovery}),/Insufficient funding/);
 flags.confirmed=false;await assert.rejects(inspectIndependentFunding(args),/confirmed/);flags.confirmed=true;flags.spent=true;await assert.rejects(inspectIndependentFunding(args),/spent/);
 assert(calls.every(c=>c[1]==='GET'));assert(calls.every(c=>!c[0].includes('xpub')));
});

test('both historical BIP84 origins preserve exact displayed receive/change paths without silent substitution',()=>{
 for(const accountPath of ["m/84'/0'/0'","m/84'/1'/0'"]){
  const r=assembleGiftWallet({account:{...account,accountPath},plan}),d=giftReceivingDetails(r,plan);
  assert.equal(d.accountPath,accountPath);assert.equal(d.path,accountPath+'/0/0');assert.equal(r.wallet.change.path,accountPath+'/0/1');
 }
 assert.throws(()=>assembleGiftWallet({account:{...account,accountPath:"m/49'/0'/0'"},plan}));
});
