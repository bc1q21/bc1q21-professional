// Public, deterministic offline fixtures only; no hardware or Bitcoin operations.
import test from 'node:test';import assert from 'node:assert/strict';
import bitcoin from 'bitcoinjs-lib';
import {PUBLIC_SYNTHETIC_ACCOUNT} from './fixtures/public-synthetic-wallet.mjs';
import {assembleGiftWallet,verifyGiftWallet,giftReceivingDetails,acknowledgeGiftAddress,requireGiftAddressAcknowledgement} from './creator-wallet-setup.mjs';
import {prepareBetaCreation,keyScript,GENESIS,digest} from './lifecycle/public-model.mjs';
import {createPublicPlan} from './public-date-planner.mjs';
import {inspectIndependentFunding} from './creator-independent-service.mjs';
import {ACTIVE_NETWORK} from './network-profiles.mjs';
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

// Creator-only eligible unconfirmed evidence; no RPC, real wallet or network.
function pendingFundingFixture({parentValue=50000,witness=true}={}){
 const {r}=funding(40000),previous=new bitcoin.Transaction();previous.addInput(Buffer.alloc(32,71),0);previous.addOutput(Buffer.from('0014'+'12'.repeat(20),'hex'),parentValue);
 const parent=new bitcoin.Transaction();parent.addInput(previous.getHash(),0);if(witness)parent.setWitness(0,[Buffer.from('01','hex')]);parent.addOutput(Buffer.from(keyScript(r.wallet.creator),'hex'),40000);
 const tip='ab'.repeat(32),flags={confirmed:false,ancestorConfirmed:true,conflict:false,spent:false,missing:false,wrongValue:false},calls=[];
 const decode=hex=>{const t=bitcoin.Transaction.fromHex(hex);return {txid:t.getId(),outputs:t.outs.map(o=>({scriptPubKeyHex:o.script.toString('hex'),valueSats:o.value}))};};
 const engine={GENESIS,address:()=>giftReceivingDetails(r,plan).address,keyScript,decodeTransaction:decode,fundingParentDetails:hex=>{const t=bitcoin.Transaction.fromHex(hex);return {txid:t.getId(),virtualSize:t.virtualSize(),coinbase:t.isCoinbase(),inputs:t.ins.map(i=>({txid:Buffer.from(i.hash).reverse().toString('hex'),vout:i.index,segwit:i.witness.length>0}))};}};
 const fetcher=async(url,options)=>{calls.push([url,options.method]);const path=new URL(url).pathname;let data;
  if(path==='/block-height/0')data=GENESIS;else if(path==='/blocks/tip/hash')data=tip;else if(path==='/block/'+tip)data={id:tip,height:100};else if(path==='/block/'+tip+'/status')data={in_best_chain:true};
  else if(path.includes('/address/'))data=[{txid:parent.getId(),vout:0,value:flags.wrongValue?40001:40000,status:{confirmed:flags.confirmed}}];
  else if(path==='/tx/'+parent.getId()+'/hex'){if(flags.missing)return {ok:false,status:404,text:async()=>''};data=parent.toHex();}
  else if(path==='/tx/'+previous.getId()+'/hex')data=previous.toHex();
  else if(path.endsWith('/status')){const confirmed=path.includes(previous.getId())?flags.ancestorConfirmed:flags.confirmed;data=confirmed?{confirmed:true,block_height:90,block_hash:tip}:{confirmed:false};}
  else if(path==='/tx/'+previous.getId()+'/outspends')data=[{spent:true,txid:flags.conflict?'88'.repeat(32):parent.getId(),vin:0}];
  else if(path==='/tx/'+parent.getId()+'/outspends')data=[flags.spent?{spent:true,txid:'99'.repeat(32)}:{spent:false}];
  else throw Error('Unexpected fixture endpoint '+path);
  return {ok:true,text:async()=>typeof data==='string'?data:JSON.stringify(data)};
 };
 return {r,parent,previous,flags,calls,args:{url:'https://synthetic.invalid',wallet:r.wallet,engine,applicationOrigin:'https://app.invalid',fetcher,includeFees:false,allowUnconfirmed:true}};
}
test('Step168F eligible unconfirmed parent verifies exact bytes/ancestors/unspent; default remains confirmed-only',async()=>{
 const x=pendingFundingFixture(),result=await inspectIndependentFunding(x.args);assert.equal(result.unconfirmedFunding,true);assert.equal(result.utxos[0].txid,x.parent.getId());assert.equal(result.utxos[0].fundingTxHex,x.parent.toHex());
 const made=prepareBetaCreation({network:ACTIVE_NETWORK,genesis:GENESIS,plan,wallet:x.r.wallet,utxos:result.utxos,discovery:x.r.discovery});assert.equal(made.principalSats,30000);
 await assert.rejects(inspectIndependentFunding({...x.args,allowUnconfirmed:false}),/confirmed/);x.flags.confirmed=true;const confirmed=await inspectIndependentFunding(x.args);assert.equal(confirmed.unconfirmedFunding,false);assert.deepEqual(confirmed.utxos,result.utxos);assert.equal(prepareBetaCreation({network:ACTIVE_NETWORK,genesis:GENESIS,plan,wallet:x.r.wallet,utxos:confirmed.utxos,discovery:x.r.discovery}).unsigned.unsignedPsbtBase64,made.unsigned.unsignedPsbtBase64);
 assert(x.calls.every(c=>c[1]==='GET'&&!c[0].includes('xpub')));
});
test('Step168F missing/replaced/conflicting/spent/wrong funding and unsupported parents reject without submission',async()=>{
 for(const [key,value,pattern] of [['missing',true,/404/],['conflict',true,/replaced|conflicted/],['spent',true,/spent/],['wrongValue',true,/amount mismatch/],['ancestorConfirmed',false,/earlier payment/]]){const x=pendingFundingFixture();x.flags[key]=value;await assert.rejects(inspectIndependentFunding(x.args),pattern);assert(x.calls.every(c=>c[1]==='GET'));}
 for(const options of [{witness:false},{parentValue:40000}]){const x=pendingFundingFixture(options);await assert.rejects(inspectIndependentFunding(x.args),/confirmation|confirm/);x.flags.confirmed=true;assert.equal((await inspectIndependentFunding(x.args)).unconfirmedFunding,false);}
});

test('Step168F provider-observed fractional-fee parent is not rejected by an invented one-sat relay floor',async()=>{const x=pendingFundingFixture({parentValue:40010});assert(10/x.parent.virtualSize()<1);assert.equal((await inspectIndependentFunding(x.args)).unconfirmedFunding,true);});

test('Step168F sufficient confirmed funds bypass irrelevant pending-policy waits; insufficient confirmed funds can combine eligible pending funds',async()=>{const x=pendingFundingFixture(),confirmed=new bitcoin.Transaction();confirmed.addInput(Buffer.alloc(32,93),0);confirmed.addOutput(Buffer.from(keyScript(x.r.wallet.creator),'hex'),100000);const original=x.args.fetcher;x.args.fetcher=async(url,options)=>{const p=new URL(url).pathname;let data;if(p.includes('/address/'))data=[{txid:confirmed.getId(),vout:0,value:100000,status:{confirmed:true}},{txid:x.parent.getId(),vout:0,value:40000,status:{confirmed:false}}];else if(p==='/tx/'+confirmed.getId()+'/hex')data=confirmed.toHex();else if(p==='/tx/'+confirmed.getId()+'/status')data={confirmed:true,block_height:90,block_hash:'ab'.repeat(32)};else if(p==='/tx/'+confirmed.getId()+'/outspends')data=[{spent:false}];else return original(url,options);return {ok:true,text:async()=>typeof data==='string'?data:JSON.stringify(data)};};x.flags.ancestorConfirmed=false;const enough=await inspectIndependentFunding({...x.args,requiredSats:30000});assert.equal(enough.unconfirmedFunding,false);assert.equal(enough.utxos.length,1);assert.equal(enough.utxos[0].txid,confirmed.getId());await assert.rejects(inspectIndependentFunding({...x.args,requiredSats:130000}),/earlier payment/);x.flags.ancestorConfirmed=true;const combined=await inspectIndependentFunding({...x.args,requiredSats:130000});assert.equal(combined.utxos.length,2);assert.equal(combined.unconfirmedFunding,true);assert.equal(combined.utxos.reduce((n,u)=>n+u.valueSats,0),140000);});
