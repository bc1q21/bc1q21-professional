// Public signed files only. Verification never grants signing/broadcast authority.
import assert from 'node:assert/strict';
import bitcoin from 'bitcoinjs-lib';
import {createHash} from 'node:crypto';
import {ACTIVE_NETWORK,ACTIVE_GENESIS,assertNetworkIdentity} from './network-profiles.mjs';
import {validateRecovery,canonical,keyScript,betaFundingQuote} from './lifecycle/public-model.mjs';
import {assembleGiftWallet} from './creator-wallet-setup.mjs';
import {snapshotFundedDistributionIntent} from './funded-distribution-intent.mjs';
import {buildUnsignedFundedDistributionPsbt} from './unsigned-funded-distribution-psbt.mjs';
import {finalizeVerifiedCreatorRegtestTransaction} from './verify-signed-funded-distribution.mjs';
export function verifySavedCreator({signed,recovery,expectedFundingAddress,expectedFundingTxid}){
 assert.deepEqual(Object.keys(signed).sort(),['format','network','genesis','txid','rawTransactionHex','signedPsbtBase64'].sort(),'Unexpected saved transaction fields');
 assert.equal(signed.format,'professional-customer-held-signed-transaction-v1');assertNetworkIdentity(signed);
 assert.equal(typeof signed.rawTransactionHex,'string');assert.match(signed.rawTransactionHex,/^(?:[0-9a-f]{2})+$/);assert(signed.rawTransactionHex.length<=200000);
 const m=validateRecovery(recovery,recovery.digest);assert.equal(m.format,'professional-public-recovery-v2','Dedicated-wallet public recovery record required');
 assert.equal(m.creatorRawHex,signed.rawTransactionHex);assert.equal(m.creatorTxid,signed.txid);
 const registration=assembleGiftWallet({account:m.discovery.publicAccount,plan:m.plan});
 assert.equal(canonical(registration.wallet),canonical(m.wallet),'Recovery wallet differs from derived dedicated gift wallet/current approved service policy');
 const fundingScript=keyScript(m.wallet.creator);assert.equal(bitcoin.address.toOutputScript(expectedFundingAddress,bitcoin.networks[ACTIVE_NETWORK==='mainnet'?'bitcoin':'regtest']).toString('hex'),fundingScript,'Expected funding address mismatch');
 assert.match(expectedFundingTxid,/^[a-f0-9]{64}$/);
 const psbt=bitcoin.Psbt.fromBase64(signed.signedPsbtBase64);assert(psbt.txInputs.length>=1&&psbt.txInputs.length<=20);
 const inputs=psbt.txInputs.map((input,i)=>{const u=psbt.data.inputs[i].witnessUtxo;assert(u,'Missing signed input metadata');return {txid:Buffer.from(input.hash).reverse().toString('hex'),vout:input.index,valueSats:u.value,scriptPubKeyHex:Buffer.from(u.script).toString('hex')};});
 assert(inputs.every(i=>i.txid===expectedFundingTxid),'Unexpected funding transaction');assert(inputs.every(i=>i.scriptPubKeyHex===fundingScript));
 const fee=m.ledger.creatorFeeSats,service=m.ledger.serviceFeeSats;
 assert.equal(service,betaFundingQuote(m.plan).serviceFeeSats,'Service fee differs from approved calculation');
 const intent=snapshotFundedDistributionIntent({network:ACTIVE_NETWORK,...(ACTIVE_NETWORK==='mainnet'?{genesis:ACTIVE_GENESIS}:{}),plan:m.plan,utxos:inputs,giftOutputs:m.releases,serviceFeeOutput:{valueSats:service,scriptPubKeyHex:keyScript(m.wallet.service)},discovery:m.discovery,changeOutput:m.ledger.changeSats?{valueSats:m.ledger.changeSats,scriptPubKeyHex:keyScript(m.wallet.change)}:null,networkFeeSats:fee});
 const unsigned=buildUnsignedFundedDistributionPsbt(intent,m.wallet.creator),verified=finalizeVerifiedCreatorRegtestTransaction(unsigned,signed.signedPsbtBase64);
 assert.equal(verified.rawTransactionHex,signed.rawTransactionHex,'Finalized signed bytes differ');assert.equal(verified.txid,signed.txid);
 const tx=bitcoin.Transaction.fromHex(signed.rawTransactionHex),funding=inputs.reduce((n,i)=>n+i.valueSats,0),outputs=tx.outs.reduce((n,o)=>n+o.value,0);
 assert.equal(funding,m.ledger.fundingSats);assert.equal(funding-outputs,fee);
 const summary={result:'PASS',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,txid:tx.getId(),wtxid:Buffer.from(tx.getHash(true)).reverse().toString('hex'),rawSha256:createHash('sha256').update(Buffer.from(signed.rawTransactionHex,'hex')).digest('hex'),fundingSats:funding,principalSats:m.plan.totalSats,serviceFeeSats:service,discoverySats:m.discovery.valueSats,miningFeeSats:fee,changeSats:m.ledger.changeSats,vsize:tx.virtualSize(),releases:m.plan.releases,signatureCryptographicallyVerified:true,transactionIntentBound:true,broadcast:false,currentInputsChecked:false};
 return {summary,inputs,wallet:m.wallet,raw:signed.rawTransactionHex};
}
