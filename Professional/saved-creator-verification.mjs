// Public signed files only. Verification never grants signing/broadcast authority.
import assert from 'node:assert/strict';
import bitcoin from 'bitcoinjs-lib';
import {sha256} from '@noble/hashes/sha256';
import {Buffer} from 'buffer';
import {ACTIVE_NETWORK,ACTIVE_GENESIS,assertNetworkIdentity} from './network-profiles.mjs';
import {validateRecovery,canonical,keyScript,creatorSize,prepareBetaCreation,digest} from './lifecycle/public-model.mjs';
import {requireGiftAddressAcknowledgement} from './creator-wallet-setup.mjs';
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
 assert.equal(service,1000+250*(m.plan.releases.length-1),'Service fee differs from approved calculation');
 const intent=snapshotFundedDistributionIntent({network:ACTIVE_NETWORK,...(ACTIVE_NETWORK==='mainnet'?{genesis:ACTIVE_GENESIS}:{}),plan:m.plan,utxos:inputs,giftOutputs:m.releases,serviceFeeOutput:{valueSats:service,scriptPubKeyHex:keyScript(m.wallet.service)},discovery:m.discovery,changeOutput:m.ledger.changeSats?{valueSats:m.ledger.changeSats,scriptPubKeyHex:keyScript(m.wallet.change)}:null,networkFeeSats:fee});
 const legacyOutputMetadata=psbt.data.outputs.every(o=>Object.keys(o).length===0);
 const unsigned=buildUnsignedFundedDistributionPsbt(intent,m.wallet.creator,legacyOutputMetadata?{}:{changeKey:m.wallet.change}),verified=finalizeVerifiedCreatorRegtestTransaction(unsigned,signed.signedPsbtBase64);
 assert.equal(verified.rawTransactionHex,signed.rawTransactionHex,'Finalized signed bytes differ');assert.equal(verified.txid,signed.txid);
 const tx=bitcoin.Transaction.fromHex(signed.rawTransactionHex),funding=inputs.reduce((n,i)=>n+i.valueSats,0),outputs=tx.outs.reduce((n,o)=>n+o.value,0);
 assert.equal(funding,m.ledger.fundingSats);assert.equal(funding-outputs,fee);
 const summary={result:'PASS',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,txid:tx.getId(),wtxid:Buffer.from(tx.getHash(true)).reverse().toString('hex'),rawSha256:Buffer.from(sha256(Buffer.from(signed.rawTransactionHex,'hex'))).toString('hex'),fundingSats:funding,principalSats:m.plan.totalSats,serviceFeeSats:service,discoverySats:m.discovery.valueSats,miningFeeSats:fee,changeSats:m.ledger.changeSats,vsize:tx.virtualSize(),releases:m.plan.releases,signatureCryptographicallyVerified:true,transactionIntentBound:true,broadcast:false,currentInputsChecked:false};
 return {summary,inputs,wallet:m.wallet,raw:signed.rawTransactionHex,legacyOutputMetadata};
}

// Restore only byte-identical already-signed data into a new, authority-free review.
// A recovered fee context is an audit aid, not a claim to the original live quote.
export function restoreSavedCreator({signed,recovery,registration,plan,revision}){
 requireGiftAddressAcknowledgement(registration,plan);
 const psbt=bitcoin.Psbt.fromBase64(signed.signedPsbtBase64),first=psbt.txInputs[0];assert(first,'Signed inputs missing');
 const address=bitcoin.payments.p2wpkh({pubkey:Buffer.from(registration.wallet.creator.publicKeyHex,'hex'),network:bitcoin.networks[ACTIVE_NETWORK==='mainnet'?'bitcoin':'regtest']}).address;
 const checked=verifySavedCreator({signed,recovery,expectedFundingAddress:address,expectedFundingTxid:Buffer.from(first.hash).reverse().toString('hex')});
 assert.equal(canonical(recovery.plan),canonical(plan),'Saved schedule differs from reviewed plan');
 assert.equal(canonical(checked.wallet),canonical(registration.wallet),'Saved dedicated wallet differs');
 assert(Number.isSafeInteger(revision)&&revision>=0);
 const fee=checked.summary.miningFeeSats,n=plan.releases.length,normal=Math.floor(fee/(300+100*n+31));
 const contexts=[{rate:2,feeEstimate:null,legacyQuote:true}];
 for(const rate of new Set([normal,normal-1]))if(rate>=1&&rate<=1000)contexts.push({rate:1,legacyQuote:true,feeEstimate:{success:true,normal:{sat_vb:rate},low_priority:{sat_vb:rate}}});
 const fallback=(fee-1000)/31;if(Number.isSafeInteger(fallback)&&fallback>=1&&fallback<=1000)contexts.push({rate:fallback,feeEstimate:null,legacyQuote:true});
 // New size-based quotes may include a remainder below the dust limit.
 const size=creatorSize(checked.inputs.length,recovery.releases,true,recovery.discovery);
 for(let rate=Math.max(1,Math.ceil((fee-545)/size));rate<=Math.min(1000,Math.floor(fee/size));rate++)
  contexts.unshift({rate,feeEstimate:{success:true,normal:{sat_vb:rate},low_priority:{sat_vb:rate}}});
 for(const context of contexts)try{
  const creation=prepareBetaCreation({network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,plan,wallet:registration.wallet,utxos:checked.inputs,discovery:registration.discovery,legacyOutputMetadata:checked.legacyOutputMetadata,...context});
  const exact=finalizeVerifiedCreatorRegtestTransaction(creation.unsigned,signed.signedPsbtBase64);
  if(exact.rawTransactionHex!==signed.rawTransactionHex||creation.feeSats!==fee)continue;
  const body={format:'professional-offline-signing-request-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,revision,...creation},request={...body,requestDigest:digest(body)};
  return {request,checked,fixedImportedFee:true};
 }catch{/* Unsupported original quote must fail closed, never change signed bytes. */}
 throw Error('Saved transaction cannot be exactly audited by the current fee policy; retain the original files/session. No replacement or new deposit is authorized.');
}
