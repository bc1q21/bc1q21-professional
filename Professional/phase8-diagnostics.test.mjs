import test from 'node:test';
import assert from 'node:assert/strict';
import bitcoin from 'bitcoinjs-lib';
import {ACTIVE_NETWORK,ACTIVE_GENESIS,activeBitcoinNetwork} from './network-profiles.mjs';
import {verifyGiftCltvOutputs} from './verify-gift-cltv-outputs.mjs';
const key='0279be667ef9dcbbac55a06295ce870b07029bfcdb2dce28d959f2815b16f81798';
function run(date){
 const locktime=Date.parse(date+'T00:00:00Z')/1000;
 const redeem=bitcoin.script.compile([bitcoin.script.number.encode(locktime),bitcoin.opcodes.OP_CHECKLOCKTIMEVERIFY,bitcoin.opcodes.OP_DROP,Buffer.from(key,'hex'),bitcoin.opcodes.OP_CHECKSIG]);
 const script=bitcoin.payments.p2sh({redeem:{output:redeem},network:activeBitcoinNetwork(bitcoin)}).output.toString('hex');
 const plan={format:'bc1q21-professional-retail-plan-preview-v1',status:'UNFUNDED_PREVIEW_NOT_SIGNABLE',releases:[{date,amountSats:12000}]};
 const intent={format:'bc1q21-professional-funded-distribution-intent-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,signed:false,broadcastAuthorized:false,gifts:[{date,locktime,valueSats:12000,scriptPubKeyHex:script}]};
 return verifyGiftCltvOutputs({intent,plan,recipientPublicKeys:[key]});
}
test('active network and valid dates through 2105',()=>{
 for(const date of ['2038-01-19','2038-01-20','2105-12-31'])assert.equal(run(date).network,ACTIVE_NETWORK);
});
test('rejects unsupported dates even before the uint32 boundary',()=>{
 for(const date of ['2106-01-01','2106-02-08'])assert.throws(()=>run(date),/Incorrect timestamp/);
});
import {MAX_JADE_CLAIM_RELEASES,prepareBeneficiaryClaim} from './beneficiary-browser-engine.mjs';
test('Jade claim limit rejects nine releases before network or signing work',async()=>{assert.equal(MAX_JADE_CLAIM_RELEASES,8);await assert.rejects(prepareBeneficiaryClaim({releases:Array.from({length:9},()=>({})),network:{},engine:{}}),/no more than eight/);});
