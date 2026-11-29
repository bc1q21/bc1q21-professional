// Independent Python/OpenSSL reconstruction/signing from words + public chain only.
import test from 'node:test';import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';import {fileURLToPath} from 'node:url';
import bitcoin from 'bitcoinjs-lib';
import {OfflineGiftWallet} from './independent-recovery/offline-wallet.mjs';
import {deriveRecoveryPublicKeys} from './independent-recovery-profile.mjs';
import {createPublicPlan} from './public-date-planner.mjs';
import {GENESIS,giftScripts,keyScript,prepareRecoveredClaim,finalizeRecoveredClaim} from './lifecycle/public-model.mjs';
import {CREATOR_SERVICE_POLICY} from './creator-service-policy.mjs';
test('independent implementation recovers without account export, txid hint, gift card or original application imports',()=>{
 const words=Array(11).fill('abandon').concat('about').join(' '),setup=new OfflineGiftWallet(words),account=setup.publicAccounts().accounts[0];setup.destroy();
 const keys=deriveRecoveryPublicKeys(account,1),plan=createPublicPlan({btc:'0.00030000',count:3,period:'monthly',start:'2030-01-02'});
 const wallet={format:'professional-regtest-public-wallet-v1',network:'regtest',genesis:GENESIS,creator:keys.funding,change:keys.destination,recipient:keys.recipient.slice(0,3),service:CREATOR_SERVICE_POLICY.key};
 const releases=giftScripts(plan,wallet),parent=new bitcoin.Transaction();parent.addInput(Buffer.alloc(32,7),0);releases.forEach(r=>parent.addOutput(Buffer.from(r.scriptPubKeyHex,'hex'),r.valueSats));
 const publicChain={network:'regtest',genesis:GENESIS,tip:{height:10,hash:'ab'.repeat(32),mediantime:releases[0].locktime+1},transactions:[{rawTransactionHex:parent.toHex(),unspentVouts:[0,1,2]}]};
 const process=spawnSync('python',[fileURLToPath(new URL('./independent-recovery/tests/reference_driver.py',import.meta.url))],{input:JSON.stringify(publicChain),encoding:'utf8',timeout:120000});
 assert.equal(process.status,0,process.stderr);const recovered=JSON.parse(process.stdout);assert.equal(recovered.recoveredReleases,3);assert.equal(recovered.principalSats,10000);
 const request=prepareRecoveredClaim({network:'regtest',genesis:GENESIS,creatorTxid:parent.getId(),creatorRawHex:parent.toHex(),releases:[{...releases[0],vout:0}],destinationScriptHex:keyScript(keys.destination),rate:2});
 const raw=bitcoin.Transaction.fromHex(recovered.rawTransactionHex),parts=bitcoin.script.decompile(raw.ins[0].script);
 const psbt=bitcoin.Psbt.fromBase64(request.unsignedPsbtBase64);psbt.updateInput(0,{partialSig:[{pubkey:Buffer.from(keys.recipient[0].publicKeyHex,'hex'),signature:parts[0]}]});
 const verified=finalizeRecoveredClaim(request,psbt.toBase64());assert.equal(verified.rawTransactionHex,recovered.rawTransactionHex);assert.equal(verified.txid,recovered.txid);assert.equal(verified.feeSats,recovered.feeSats);
});
