// Build-bound policy, never selected by URL, storage, imported records or caller approval.
import assert from 'node:assert/strict';
import {ACTIVE_NETWORK_PROFILE,NETWORK_PROFILES,assertNetworkIdentity} from './network-profiles.mjs';
import {CREATOR_SERVICE_POLICY} from './creator-service-policy.mjs';
import {MAINNET_SERVICE_CANDIDATE} from './mainnet-service-policy.mjs';
import {validateServiceSnapshot,approvedMainnetServiceDestination,configSha256,mainnetServiceDestination} from './shared-service-policy.mjs';
export function validateRegtestServicePolicy(policy){
 assert.equal(policy?.approved,true,'Regtest service destination approval required');
 assertNetworkIdentity(policy,NETWORK_PROFILES.regtest);
 assert.ok(typeof policy.id==='string'&&policy.id.length>0);
 assert.deepEqual(Object.keys(policy.key).sort(),['masterFingerprintHex','path','publicKeyHex']);
 assert.match(policy.key.publicKeyHex,/^(02|03)[0-9a-f]{64}$/);
 assert.match(policy.key.masterFingerprintHex,/^[0-9a-f]{8}$/);
 assert.match(policy.key.path,/^m\/84'\/0'\/0'\/[01]\/\d+$/);
 return policy;
}
export function currentServiceDestination(profile=ACTIVE_NETWORK_PROFILE){
 assert.equal(profile,ACTIVE_NETWORK_PROFILE,'Service policy cannot change active network');
 if(profile===NETWORK_PROFILES.regtest)return {kind:'public-key',policy:validateRegtestServicePolicy(CREATOR_SERVICE_POLICY)};
 validateServiceSnapshot(MAINNET_SERVICE_CANDIDATE);
 // Destination approval does not change the independently pinned active network.
 return {kind:'address-script',policy:approvedMainnetServiceDestination(MAINNET_SERVICE_CANDIDATE)};
}
export function candidateServicePolicyDigest(){
 validateServiceSnapshot(MAINNET_SERVICE_CANDIDATE);
 return configSha256(JSON.stringify(MAINNET_SERVICE_CANDIDATE));
}

export function currentServiceRecord(){
 const selected=currentServiceDestination();
 if(selected.kind==='public-key')return {...selected.policy.key};
 const policy=selected.policy;
 return {kind:'mainnet-address-script',address:policy.address,scriptPubKeyHex:policy.scriptPubKeyHex,policyDigest:candidateServicePolicyDigest()};
}
export function verifyAddressServiceRecord(record){
 assert.equal(ACTIVE_NETWORK_PROFILE,NETWORK_PROFILES.mainnet,'Address service policy is Mainnet only');
 assert.deepEqual(record,currentServiceRecord(),'Service address or policy changed');
 return record.scriptPubKeyHex;
}

// Recovery validates actual historical funded outputs, not today's fee approval.
export function validateHistoricalServiceRecord(record){
 assert.ok(record&&record.kind==='mainnet-address-script');
 assert.deepEqual(Object.keys(record).sort(),['address','kind','policyDigest','scriptPubKeyHex']);
 assert.match(record.policyDigest,/^[0-9a-f]{64}$/);
 assert.equal(mainnetServiceDestination(record.address).scriptPubKeyHex,record.scriptPubKeyHex);
 return record.scriptPubKeyHex;
}
