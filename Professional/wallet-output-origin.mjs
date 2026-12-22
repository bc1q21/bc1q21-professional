// Public derivation only: never label an output from its address or fingerprint alone.
import assert from 'node:assert/strict';
import bitcoin from 'bitcoinjs-lib';
import {Buffer} from 'buffer';
import {activeBitcoinNetwork} from './network-profiles.mjs';
import {deriveRecoveryPublicKeys} from './independent-recovery-profile.mjs';
const same=(a,b)=>a?.publicKeyHex===b.publicKeyHex&&a?.path===b.path&&a?.masterFingerprintHex===b.masterFingerprintHex;
export function walletOutputOrigin(key,scriptHex){
 const pubkey=Buffer.from(key.publicKeyHex,'hex');
 assert.equal(bitcoin.payments.p2wpkh({pubkey,network:activeBitcoinNetwork(bitcoin)}).output.toString('hex'),scriptHex,'Wallet output script differs from derived public key');
 return [{pubkey,masterFingerprint:Buffer.from(key.masterFingerprintHex,'hex'),path:key.path}];
}
export function creatorOutputOrigins(intent,signer,changeKey){
 if(!intent.discovery)return {};
 const keys=deriveRecoveryPublicKeys(intent.discovery.publicAccount,intent.discovery.index);
 // Historical mixed-account workflows are not the current dedicated gift wallet.
 if(!same(signer,keys.funding))return {};
 if(intent.change)assert.ok(same(changeKey,keys.destination),'Change key differs from dedicated account');
 return {discovery:walletOutputOrigin(keys.discovery,intent.discovery.scriptPubKeyHex),
  ...(intent.change?{change:walletOutputOrigin(keys.destination,intent.change.scriptPubKeyHex)}:{})};
}
export function claimOutputOrigin(account,releases,scriptHex){
 const keys=deriveRecoveryPublicKeys(account,1);
 assert.ok(releases.every(r=>keys.recipient.some(k=>same(r.key,k))),'Claim releases differ from dedicated account');
 return walletOutputOrigin(keys.destination,scriptHex);
}
