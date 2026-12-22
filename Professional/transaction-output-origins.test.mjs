import test from 'node:test';
import assert from 'node:assert/strict';
import bitcoin from 'bitcoinjs-lib';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {makeCryptoPsbtFrames} from './crypto-psbt-frames.mjs';
import {decodeCryptoPsbtFrames} from './crypto-psbt-transport.mjs';
import {funded} from './test-support/mainnet-qualification-fixture.mjs';
import {syntheticPublicKey,signSyntheticHash} from './fixtures/public-synthetic-wallet.mjs';

async function example(count=1,index=1,change=true){
 const f=await funded(),{E,account}=f;
 const plan=E.validatePublicPlan(Array.from({length:count},(_,i)=>({date:new Date(Date.UTC(2038,i,20)).toISOString().slice(0,10),amountSats:10000})),10000*count);
 const registration=E.assembleGiftWallet({account,plan});
 const inputCount=count===24?20:1,quote=E.betaFundingQuote(plan,{inputCount}),funding=new bitcoin.Transaction();
 funding.addInput(Buffer.alloc(32,17),0);const total=quote.estimatedTotalSats+(change?10000:0);
 for(let i=0;i<inputCount;i++)funding.addOutput(Buffer.from(E.keyScript(registration.wallet.creator),'hex'),Math.floor(total/inputCount)+(i===0?total%inputCount:0));
 const options={network:'mainnet',genesis:E.GENESIS,plan,wallet:registration.wallet,discovery:{publicAccount:account,index},utxos:funding.outs.map((o,vout)=>({txid:funding.getId(),vout,valueSats:o.value,scriptPubKeyHex:o.script.toString('hex')}))};
 const c=E.prepareBetaCreation(options);
 const psbt=bitcoin.Psbt.fromBase64(c.unsigned.unsignedPsbtBase64);
 const independent={network:'mainnet',accountXpub:account.accountXpub,masterFingerprintHex:account.masterFingerprintHex,releases:plan.releases,locatorIndex:index,serviceScriptHex:E.keyScript(registration.wallet.service),miningFeeSats:c.feeSats};
 const evidence={unsignedPsbtBase64:c.unsigned.unsignedPsbtBase64,previousTransactions:[funding.toHex()]};
 return {f,E,options,account,c,psbt,independent,evidence};
}
function runIndependent(review,evidence){
 const dir=fileURLToPath(new URL('./independent-recovery/',import.meta.url));
 const p=spawnSync(process.env.PYTHON||'python3',['-B','-c','import json, sys; from verify_funding import verify; print(json.dumps(verify(*json.load(sys.stdin))))'],{cwd:dir,input:JSON.stringify([review,evidence]),encoding:'utf8'});
 return p;
}
test('dedicated creator origins on locator and change only; exact signed return and claim output',async()=>{
 const {E,account,c,psbt,options}=await example(1,20,true);
 assert.deepEqual(psbt.data.outputs.slice(0,2),[{},{}]);
 assert.equal(psbt.data.outputs[2].bip32Derivation[0].path,"m/84'/0'/0'/0/22");
 assert.equal(psbt.data.outputs[3].bip32Derivation[0].path,"m/84'/0'/0'/0/1");
 psbt.signInput(0,{publicKey:syntheticPublicKey(0,0),sign:h=>signSyntheticHash(0,0,h)});
 const final=E.finalizeCreation(c,psbt.toBase64()),gifts=E.giftScripts(c.plan,c.wallet);
 const claim=E.prepareRecoveredClaim({network:'mainnet',genesis:E.GENESIS,creatorTxid:final.txid,creatorRawHex:final.rawTransactionHex,releases:[{...gifts[0],vout:0}],destinationScriptHex:E.keyScript(c.wallet.change),destinationAccount:account});
 const cp=bitcoin.Psbt.fromBase64(claim.unsignedPsbtBase64);
 assert.equal(cp.data.outputs[0].bip32Derivation[0].path,"m/84'/0'/0'/0/1");
 cp.signInput(0,{publicKey:syntheticPublicKey(1,0),sign:h=>signSyntheticHash(1,0,h)});
 assert.ok(E.finalizeRecoveredClaim(claim,cp.toBase64()).txid);
 assert.throws(()=>E.prepareRecoveredClaim({...claim,destinationScriptHex:E.keyScript(c.wallet.creator)}),/script differs/);
 const tampered=bitcoin.Psbt.fromBase64(psbt.toBase64());delete tampered.data.outputs[2].bip32Derivation;
 assert.throws(()=>E.finalizeCreation(c,tampered.toBase64()),/metadata changed/);
 const historical=E.prepareBetaCreation({...options,legacyOutputMetadata:true});
 assert.deepEqual(bitcoin.Psbt.fromBase64(historical.unsigned.unsignedPsbtBase64).data.outputs,[{},{},{},{}]);
 const old=bitcoin.Psbt.fromBase64(historical.unsigned.unsignedPsbtBase64);
 assert.equal(old.data.globalMap.unsignedTx.toBuffer().toString('hex'),psbt.data.globalMap.unsignedTx.toBuffer().toString('hex'));
 old.signInput(0,{publicKey:syntheticPublicKey(0,0),sign:h=>signSyntheticHash(0,0,h)});
 const oldFinal=E.finalizeCreation(historical,old.toBase64()),recovery=E.recoveryManifest(historical,oldFinal.rawTransactionHex);
 const saved={format:'professional-customer-held-signed-transaction-v1',network:'mainnet',genesis:E.GENESIS,txid:oldFinal.txid,rawTransactionHex:oldFinal.rawTransactionHex,signedPsbtBase64:old.toBase64()};
 const checked=E.verifySavedCreator({signed:saved,recovery,expectedFundingAddress:bitcoin.address.fromOutputScript(Buffer.from(E.keyScript(c.wallet.creator),'hex')),expectedFundingTxid:options.utxos[0].txid});
 assert.equal(checked.legacyOutputMetadata,true);assert.equal(checked.summary.txid,final.txid);
});
test('independent public-only verifier matches 1 and 24 release transactions, locator boundaries, change/no-change and rejects alterations',async()=>{
 for(const [n,index,change] of [[1,1,false],[24,20,true]]){
  const {independent,evidence,c,psbt}=await example(n,index,change);
  const raw=Buffer.from(evidence.unsignedPsbtBase64,'base64');assert.deepEqual(decodeCryptoPsbtFrames(makeCryptoPsbtFrames(raw,{fragmentLength:120,frameCount:128})),raw);
  const result=runIndependent(independent,evidence);assert.equal(result.status,0,result.stderr);
  const report=JSON.parse(result.stdout);assert.equal(report.result,'MATCH');assert.equal(report.changeSats,c.changeSats);assert.equal(report.serviceAddress,bitcoin.address.fromOutputScript(Buffer.from(independent.serviceScriptHex,'hex')));assert.equal(report.locatorAddress,bitcoin.address.fromOutputScript(Buffer.from(c.discovery.scriptPubKeyHex,'hex')));assert.equal(report.verifiedMiningFeeSats,c.feeSats);assert.deepEqual(report.releases.map(r=>r.address),c.intent.gifts.map(g=>bitcoin.address.fromOutputScript(Buffer.from(g.scriptPubKeyHex,'hex'))));
  for(const edit of [r=>r.releases[0].date='2038-01-19',r=>r.releases[0].amountSats++,r=>r.serviceScriptHex='0014'+'22'.repeat(20),r=>r.miningFeeSats++,r=>r.locatorIndex=index===1?20:1,r=>r.network='regtest']){
   const r=structuredClone(independent);edit(r);assert.notEqual(runIndependent(r,evidence).status,0);
  }
  assert.notEqual(runIndependent(independent,{...evidence,previousTransactions:[]}).status,0);
  const extra=bitcoin.Psbt.fromBase64(psbt.toBase64());extra.addOutput({script:Buffer.from('0014'+'12'.repeat(20),'hex'),value:546});assert.notEqual(runIndependent(independent,{...evidence,unsignedPsbtBase64:extra.toBase64()}).status,0);
  delete psbt.data.outputs[n+1].bip32Derivation;
  assert.notEqual(runIndependent(independent,{...evidence,unsignedPsbtBase64:psbt.toBase64()}).status,0);
 }
});
