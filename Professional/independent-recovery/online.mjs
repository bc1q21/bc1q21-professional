// Public-only chain operations. Never import offline-wallet or accept recovery words.
import {ACTIVE_NETWORK,ACTIVE_GENESIS,assertNetworkIdentity} from '../network-profiles.mjs';
import * as E from '../lifecycle/public-model.mjs';
import {deriveRecoveryPublicKeys,inspectRedemptionTransaction} from '../independent-recovery-profile.mjs';
import {matchPublicOutputs} from '../recovery-proof/public-discovery.mjs';
import {discoverBeneficiary,prepareBeneficiaryClaim} from '../beneficiary-browser-engine.mjs';
import {transactionNetwork} from '../browser-transaction-network.mjs';
import bitcoin from 'bitcoinjs-lib';import assert from 'node:assert/strict';
const engine={...E,GENESIS:ACTIVE_GENESIS,deriveRecoveryPublicKeys,inspectRedemptionTransaction,address:E.keyAddress,decodeTransaction:raw=>{const tx=bitcoin.Transaction.fromHex(raw);return {txid:tx.getId(),outputs:tx.outs.map(o=>({valueSats:o.value,scriptPubKeyHex:o.script.toString('hex')}))};}};
export function recoveryNetwork(url,fetcher=fetch){return transactionNetwork({url,engine,applicationOrigin:'http://127.0.0.1:8766',fetcher});}
export async function discoverAccounts(input,network){
 assertNetworkIdentity(input);assert.equal(input.format,'professional-emergency-public-accounts-v1');assert.ok(Array.isArray(input.accounts)&&input.accounts.length>=1&&input.accounts.length<=2);
 const found=[];
 for(const publicAccount of input.accounts){let coverage;const releases=await discoverBeneficiary({account:publicAccount,network,engine,match:matchPublicOutputs,includeFundingHistory:true,onCoverage:c=>{coverage=c;}});found.push({publicAccount,releases,coverage});}
 return {format:'professional-emergency-inventory-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,accounts:found};
}
export async function prepareSelection(inventory,accountIndex,releaseIndices,network){
 assertNetworkIdentity(inventory);assert.equal(inventory.format,'professional-emergency-inventory-v1');
 assert.ok(Number.isInteger(accountIndex)&&inventory.accounts[accountIndex]);const selected=inventory.accounts[accountIndex];
 assert.ok(Array.isArray(releaseIndices)&&releaseIndices.length&&new Set(releaseIndices).size===releaseIndices.length);
 const releases=releaseIndices.map(i=>{assert.ok(Number.isInteger(i)&&selected.releases[i]);return selected.releases[i];});
 const tip=await network.tip(),request=await prepareBeneficiaryClaim({releases,account:selected.publicAccount,network,engine});
 if((await network.tip()).hash!==tip.hash)throw Error('Chain changed; reprepare');
 return {format:'professional-emergency-proposal-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,publicAccount:selected.publicAccount,tip,request};
}
export async function verifyAndBroadcast(bundle,network,{approve=false,state={}}={}){
 assertNetworkIdentity(bundle);assert.equal(bundle.format,'professional-emergency-signed-v1');assert.equal(approve,true,'Explicit broadcast approval required');
 const checked=E.finalizeRecoveredClaim(bundle.request,bundle.signedPsbtBase64);assert.equal(checked.rawTransactionHex,bundle.rawTransactionHex);assert.equal(checked.txid,bundle.txid);
 const revalidate=async()=>{const fresh=await prepareBeneficiaryClaim({releases:bundle.request.releases,account:bundle.publicAccount,network,engine,reviewedRate:bundle.request.rate});assert.equal(E.canonical(fresh),E.canonical(bundle.request),'Signed recovery context changed');};
 const prior=await network.observe(checked.rawTransactionHex);if(prior.state!=='NOT OBSERVED')return prior;
 await revalidate();return network.submit({raw:checked.rawTransactionHex,state,revalidate});
}
