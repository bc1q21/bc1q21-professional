import {MAINNET_SERVICE_APPROVAL} from './mainnet-service-policy.mjs';
// Public, deterministic validation only. No network access or remote JavaScript execution.
import assert from 'node:assert/strict';
import bitcoin from 'bitcoinjs-lib';
import {Buffer} from 'buffer';
import {sha256} from '@noble/hashes/sha256';
import {NETWORK_PROFILES} from './network-profiles.mjs';
export const SERVICE_SOURCE_REPOSITORY='bc1q21/bc1q21';
export const SERVICE_SOURCE_PATH='Frontend/service-fee-address.js';
export const configSha256=text=>Buffer.from(sha256(new TextEncoder().encode(text))).toString('hex');
export function parseServiceConfiguration(text){
 assert.equal(typeof text,'string');assert.ok(text.length<=256,'Service configuration too large');
 // One literal assignment only: never evaluate source, comments, escapes or expressions.
 const m=/^window\.BC1Q21_SERVICE_FEE_ADDRESS = '([a-zA-Z0-9]{14,90})';\r?\n?$/.exec(text);
 assert.ok(m,'Expected exact service address assignment');return m[1];
}
export function mainnetServiceDestination(address){
 assert.equal(typeof address,'string');assert.equal(address,address.toLowerCase(),'Canonical lowercase Mainnet address required');
 // Current owner-approved architecture uses native SegWit v0 P2WPKH only.
 assert.ok(/^bc1q[ac-hj-np-z02-9]{38}$/.test(address),'Expected Mainnet P2WPKH address');
 const script=bitcoin.address.toOutputScript(address,bitcoin.networks.bitcoin);
 assert.ok(/^0014[0-9a-f]{40}$/.test(script.toString('hex')),'Unsupported service output type');
 assert.equal(bitcoin.address.fromOutputScript(script,bitcoin.networks.bitcoin),address);
 return {address,scriptPubKeyHex:script.toString('hex')};
}
export function serviceSnapshot({sourceCommit,sourceText,expectedConfigSha256}){
 assert.match(sourceCommit,/^[0-9a-f]{40}$/,'Exact source commit required');
 assert.match(expectedConfigSha256,/^[0-9a-f]{64}$/,'Reviewed configuration digest required');
 assert.equal(configSha256(sourceText),expectedConfigSha256,'Reviewed source configuration mismatch');
 const destination=mainnetServiceDestination(parseServiceConfiguration(sourceText));
 return {format:'bc1q21-mainnet-service-policy-v1',network:'mainnet',genesis:NETWORK_PROFILES.mainnet.genesis,
  approved:false,ownershipVerified:false,...destination,source:{repository:SERVICE_SOURCE_REPOSITORY,path:SERVICE_SOURCE_PATH,commit:sourceCommit,configSha256:expectedConfigSha256,configuration:sourceText}};
}
export function validateServiceSnapshot(snapshot){
 assert.ok(snapshot&&typeof snapshot==='object');
 const expected=serviceSnapshot({sourceCommit:snapshot.source?.commit,sourceText:snapshot.source?.configuration,expectedConfigSha256:snapshot.source?.configSha256});
 assert.deepEqual(snapshot,expected,'Service policy content/provenance mismatch');return expected;
}
// A reviewed source approval binds exact config bytes, not a caller-supplied wallet.
// Active network selection remains an independent gate.
export function approvedMainnetServiceDestination(snapshot){
 validateServiceSnapshot(snapshot);
 const approval=MAINNET_SERVICE_APPROVAL; // Never accept caller-provided approval authority.
 assert.deepEqual(Object.keys(approval).sort(),['approved','configSha256','date','method']);
 assert.equal(approval.approved,true,'Mainnet service destination approval pending');
 assert.equal(approval.configSha256,snapshot.source.configSha256,'Destination approval does not bind this configuration');
 assert.equal(approval.method,'owner-reported-wallet-history','Unsupported approval evidence');
 assert.match(approval.date,/^\d{4}-\d{2}-\d{2}$/);
 return {...snapshot,approved:true,ownershipVerified:false,approval:{...approval}};
}
