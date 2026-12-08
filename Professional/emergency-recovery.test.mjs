// Disposable PUBLIC BIP39 test vector. NEVER fund these words. No owner secrets.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';import bitcoin from 'bitcoinjs-lib';
import {OfflineGiftWallet,validateTwelveWords} from './independent-recovery/offline-wallet.mjs';
import {recoveryNetwork,discoverAccounts,prepareSelection,verifyAndBroadcast} from './independent-recovery/online.mjs';
import {deriveRecoveryPublicKeys} from './independent-recovery-profile.mjs';
import {createPublicPlan} from './public-date-planner.mjs';
import * as E from './lifecycle/public-model.mjs';
import {CREATOR_SERVICE_POLICY} from './creator-service-policy.mjs';
import {ACTIVE_NETWORK,ACTIVE_GENESIS} from './network-profiles.mjs';
const words=Array(11).fill('abandon').concat('about').join(' '),hash=n=>n.toString(16).padStart(64,'0');
test('12 words reproduce independently checked Retail scure public accounts without hardware',()=>{
 const expected=JSON.parse(readFileSync(new URL('./independent-recovery/synthetic-public-vector.json',import.meta.url))),w=new OfflineGiftWallet(words);
 try{assert.deepEqual(w.publicAccounts().accounts,expected.accounts);assert.deepEqual(w.publicNode('m'),expected.rootPublic);assert.equal(Object.hasOwn(w,'privateKey'),false);assert(!JSON.stringify(w.publicAccounts()).includes(words));}finally{w.destroy();}
 assert.throws(()=>w.publicAccounts(),/destroyed/);
 for(const wrong of [words+' abandon',Array(12).fill('abandon').join(' '),'not a mnemonic'])assert.throws(()=>validateTwelveWords(wrong));
});
function publicChain(marker=true){
 const setup=new OfflineGiftWallet(words),account=setup.publicAccounts().accounts[0];setup.destroy();
 const keys=deriveRecoveryPublicKeys(account,1),plan=createPublicPlan({btc:'0.00030000',count:3,period:'monthly',start:'2030-01-02'});
 const wallet={format:'professional-regtest-public-wallet-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,creator:keys.funding,change:keys.destination,service:CREATOR_SERVICE_POLICY.key,recipient:keys.recipient.slice(0,3)};
 const gifts=E.giftScripts(plan,wallet),parent=new bitcoin.Transaction();parent.addInput(Buffer.alloc(32,29),0);gifts.forEach(g=>parent.addOutput(Buffer.from(g.scriptPubKeyHex,'hex'),g.valueSats));
 if(marker)parent.addOutput(Buffer.from(E.keyScript(keys.discovery),'hex'),546);
 const txid=parent.getId(),raw=parent.toHex();let tip={height:12,hash:hash(12),mediantime:gifts[0].locktime+1},signedRaw=null,confirmed=false,posts=0;
 const funding=E.keyAddress(keys.funding),locator=E.keyAddress(keys.discovery),status={confirmed:true,block_height:10,block_hash:hash(10)};
 const fetcher=async(url,options)=>{assert.equal(new URL(url).origin,'https://emergency.invalid');const path=new URL(url).pathname;let body,code=200;
 if(options.method==='POST'){posts++;signedRaw=options.body;body=bitcoin.Transaction.fromHex(signedRaw).getId();}
 else if(path==='/block-height/0')body=ACTIVE_GENESIS;else if(path==='/blocks/tip/hash')body=tip.hash;
 else if(path==='/block/'+tip.hash)body={...tip,id:tip.hash};
 else if(path.startsWith('/address/'))body=(path==='/address/'+funding+'/txs'||marker&&path==='/address/'+locator+'/txs')?[{txid,status}]:[];
 else if(path==='/tx/'+txid+'/hex')body=raw;else if(path==='/tx/'+txid+'/status')body=status;
 else if(path==='/tx/'+txid+'/outspends')body=gifts.map((_,i)=>({spent:!!signedRaw&&i===0})).concat(marker?[{spent:false}]:[]);
 else if(path.startsWith('/block/')&&path.endsWith('/status'))body={in_best_chain:true};else if(path==='/fee-estimates')body={'6':2,'12':1};
 else if(signedRaw&&path==='/tx/'+bitcoin.Transaction.fromHex(signedRaw).getId()+'/hex')body=signedRaw;
 else if(signedRaw&&path==='/tx/'+bitcoin.Transaction.fromHex(signedRaw).getId()+'/status')body=confirmed?{confirmed:true,block_height:tip.height,block_hash:tip.hash}:{confirmed:false};
 else {body='not found';code=404;}return {ok:code===200,status:code,text:async()=>typeof body==='string'?body:JSON.stringify(body)};};
 return {network:recoveryNetwork('https://emergency.invalid',fetcher),posts:()=>posts,confirm:()=>{confirmed=true;tip={...tip,hash:hash(13),height:13};}};
}
test('words-only emergency replay discovers markerless historical gift, signs offline and exports for mocked independent broadcast',async()=>{
 // Recovery receives words and public chain access only: no setup account/ID/package.
 const chain=publicChain(false),recovery=new OfflineGiftWallet(words);
 try{
  const accounts=recovery.publicAccounts(),inventory=await discoverAccounts(accounts,chain.network);
  assert.equal(inventory.accounts[0].releases.length,3);assert.equal(inventory.accounts[1].releases.length,0);
  const proposal=await prepareSelection(inventory,0,[0],chain.network);
  assert.throws(()=>recovery.signProposal(proposal,()=>false),/approval/);
  const signed=recovery.signProposal(proposal,r=>r.payoutSats+r.feeSats===r.principalSats);
  const tx=bitcoin.Transaction.fromHex(signed.rawTransactionHex);assert.equal(tx.outs.length,1);assert.equal(tx.outs[0].value,signed.request.payoutSats);
  await assert.rejects(verifyAndBroadcast(signed,chain.network),/approval/);
  assert.equal((await verifyAndBroadcast(signed,chain.network,{approve:true})).state,'MEMPOOL OBSERVED');assert.equal(chain.posts(),1);
  chain.confirm();assert.equal((await chain.network.observe(signed.rawTransactionHex)).state,'CONFIRMED');
  assert.equal((await verifyAndBroadcast(signed,chain.network,{approve:true})).state,'CONFIRMED');assert.equal(chain.posts(),1);
  for(const mutate of [p=>p.network='mainnet',p=>p.tip.mediantime=0,p=>p.request.feeSats++,p=>p.request.destinationScriptHex='0014'+'02'.repeat(20),p=>p.publicAccount.masterFingerprintHex='00000000']){const p=JSON.parse(JSON.stringify(proposal));mutate(p);assert.throws(()=>recovery.signProposal(p,()=>true));}
 }finally{recovery.destroy();}
});
test('normal hosted/runtime bundles do not contain emergency seed intake or signer code',()=>{
 for(const n of ['creator-browser.bundle.js','professional-verifier.bundle.js','beneficiary-discovery.worker.js'])assert(!readFileSync(new URL('./browser-integration/'+n,import.meta.url),'utf8').includes('OfflineGiftWallet'));
});

// Step168.56: public-chain fixture includes realistic spending status, VIN and
// cryptographically signed CLTV bytes. Fresh recovery receives no original ID/record.
function partiallyRedeemedChain({fault=null,spent=true,marker=true}={}){
 const setup=new OfflineGiftWallet(words),account=setup.publicAccounts().accounts[0],keys=deriveRecoveryPublicKeys(account,1);
 const plan=createPublicPlan({btc:'0.00030000',count:3,period:'monthly',start:'2030-01-02'});
 const wallet={format:'professional-regtest-public-wallet-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,creator:keys.funding,change:keys.destination,service:CREATOR_SERVICE_POLICY.key,recipient:keys.recipient.slice(0,3)};
 const gifts=E.giftScripts(plan,wallet),parent=new bitcoin.Transaction();parent.addInput(Buffer.alloc(32,41),0);gifts.forEach(g=>parent.addOutput(Buffer.from(g.scriptPubKeyHex,'hex'),g.valueSats));if(marker)parent.addOutput(Buffer.from(E.keyScript(keys.discovery),'hex'),546);
 const raw=parent.toHex(),txid=parent.getId(),tip={height:20,hash:hash(20),mediantime:gifts[1].locktime+1},first={...gifts[0],network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,txid,vout:0,rawTransactionHex:raw};
 let signed;
 try{const request=E.prepareRecoveredClaim({network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,creatorTxid:txid,creatorRawHex:raw,releases:[first],destinationScriptHex:E.keyScript(keys.destination),rate:2});signed=setup.signProposal({format:'professional-emergency-proposal-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,publicAccount:account,tip,request},()=>true);}finally{setup.destroy();}
 const claim=bitcoin.Transaction.fromHex(signed.rawTransactionHex);if(fault==='invalid-signature')claim.ins[0].script[10]^=1;if(fault==='unrelated-input')claim.ins[0].hash=Buffer.alloc(32,66);
 const spendingRaw=claim.toHex(),spendingId=claim.getId(),reportedId=fault==='wrong-txid'?hash(99):spendingId;
 const parentStatus={confirmed:true,block_height:10,block_hash:hash(10),block_time:gifts[0].locktime-100};
 const claimStatus={confirmed:true,block_height:11,block_hash:hash(11),block_time:gifts[0].locktime+100};
 const requests=[];let posts=0;
 const fetcher=async(url,options)=>{
  assert.equal(new URL(url).origin,'https://emergency.invalid');assert.equal(options.method,'GET');requests.push(new URL(url).pathname);if(options.method==='POST')posts++;
  const path=new URL(url).pathname;let body,code=200;
  if(path==='/block-height/0')body=ACTIVE_GENESIS;
  else if(path==='/blocks/tip/hash')body=tip.hash;
  else if(path==='/block/'+tip.hash)body={...tip,id:tip.hash};
  else if(path.startsWith('/address/'))body=[E.keyAddress(keys.funding),...(marker?[E.keyAddress(keys.discovery)]:[])].some(a=>path==='/address/'+a+'/txs')?[{txid,status:parentStatus}]:[];
  else if(path==='/tx/'+txid+'/hex')body=raw;
  else if(path==='/tx/'+txid+'/status')body=parentStatus;
  else if(path==='/tx/'+txid+'/outspends'){
   const previous={spent:true,txid:reportedId,vin:fault==='wrong-vin'?1:0,status:fault==='malformed-status'?{confirmed:'yes'}:claimStatus};
   if(fault==='missing-txid')delete previous.txid;if(fault==='missing-status')delete previous.status;
   body=gifts.map((_,i)=>spent&&i===0?previous:{spent:false}).concat(marker?[{spent:false}]:[]);
  }else if(path==='/tx/'+reportedId+'/hex'){body=spendingRaw;if(fault==='missing-raw'){body='not found';code=404;}}
  else if(path==='/tx/'+reportedId+'/status')body=fault==='inconsistent-status'?{confirmed:false}:claimStatus;
  else if(path.startsWith('/block/')&&path.endsWith('/status'))body={in_best_chain:!(fault==='orphaned-spend'&&path==='/block/'+hash(11)+'/status'),height:path.includes(hash(11))?11:10};
  else if(path==='/fee-estimates')body={'6':2,'12':1};
  else{body='not found';code=404;}
  return {ok:code===200,status:code,text:async()=>typeof body==='string'?body:JSON.stringify(body)};
 };
 return {network:recoveryNetwork('https://emergency.invalid',fetcher),requests,posts:()=>posts,spendingId,txid};
}

test('Step16856 fresh seed-only rediscovery verifies spent release and prepares only remaining mature funds',async()=>{
 const chain=partiallyRedeemedChain(),fresh=new OfflineGiftWallet(words);
 try{
  const inventory=await discoverAccounts(fresh.publicAccounts(),chain.network),rows=inventory.accounts[0].releases;
  assert.equal(rows.length,3);assert.equal(inventory.accounts[1].releases.length,0);
  assert.equal(rows[0].unspent,false);assert.equal(rows[0].spendingState,'confirmed');assert.equal(rows[0].spendingTxid,chain.spendingId);
  assert.deepEqual(rows.slice(1).map(r=>[r.unspent,r.mature]),[[true,true],[true,false]]);
  assert(chain.requests.includes('/tx/'+chain.spendingId+'/hex'));assert(chain.requests.includes('/tx/'+chain.spendingId+'/status'));
  const proposal=await prepareSelection(inventory,0,[1],chain.network);assert.equal(proposal.request.principalSats,10000);assert.equal(proposal.request.payoutSats+proposal.request.feeSats,10000);assert.equal(proposal.request.feeSats,398);
  assert.deepEqual(proposal.request.releases.map(r=>r.vout),[1]);const signed=fresh.signProposal(proposal,()=>true),tx=bitcoin.Transaction.fromHex(signed.rawTransactionHex);
  assert.equal(tx.ins.length,1);assert.equal(tx.ins[0].index,1);assert.equal(tx.outs[0].value,9602);assert.equal(tx.outs[0].script.toString('hex'),E.keyScript(deriveRecoveryPublicKeys(inventory.accounts[0].publicAccount,1).destination));
  await assert.rejects(prepareSelection(inventory,0,[0],chain.network),/spent or immature/);
  await assert.rejects(prepareSelection(inventory,0,[2],chain.network),/spent or immature/);
  assert.equal(chain.posts(),0);
 }finally{fresh.destroy();}
});

for(const [fault,reason] of Object.entries({'malformed-status':/Invalid transaction status/,'missing-raw':/HTTP 404/,'wrong-txid':/Spending transaction bytes differ/,'inconsistent-status':/Spending observation unavailable/,'invalid-signature':/Redemption signature invalid/,'unrelated-input':/Spending transaction input differs/,'wrong-vin':/Spending transaction input differs/,'missing-txid':/Spending transaction reference required/,'orphaned-spend':/Funding reorganized or inconsistent best chain/}))test('Step16856 terminal rediscovery fails closed for '+fault,async()=>{
 const chain=partiallyRedeemedChain({fault}),fresh=new OfflineGiftWallet(words);
 try{await assert.rejects(discoverAccounts(fresh.publicAccounts(),chain.network),reason);assert.equal(chain.posts(),0);}finally{fresh.destroy();}
});

test('Step16856 missing spending status stays unknown and nonredeemable without blocking independently verified unspent releases',async()=>{
 const chain=partiallyRedeemedChain({fault:'missing-status'}),fresh=new OfflineGiftWallet(words);
 try{const inv=await discoverAccounts(fresh.publicAccounts(),chain.network);assert.equal(inv.accounts[0].releases[0].spendingState,'unknown');assert.equal(inv.accounts[0].releases[0].unspent,false);await assert.rejects(prepareSelection(inv,0,[0],chain.network),/spent or immature/);const p=await prepareSelection(inv,0,[1],chain.network);assert.equal(p.request.principalSats,10000);assert.equal(chain.posts(),0);}finally{fresh.destroy();}
});

test('Step16856 entirely unspent locator gift recovery remains available without spending lookup',async()=>{
 const chain=partiallyRedeemedChain({spent:false}),fresh=new OfflineGiftWallet(words);
 try{const inv=await discoverAccounts(fresh.publicAccounts(),chain.network);assert.equal(inv.accounts[0].releases.length,3);assert(inv.accounts[0].releases.every(r=>r.unspent&&r.spendingState==='unspent'));const p=await prepareSelection(inv,0,[0,1],chain.network);assert.equal(p.request.principalSats,20000);assert(!chain.requests.includes('/tx/'+chain.spendingId+'/hex'));assert.equal(chain.posts(),0);}finally{fresh.destroy();}
});
