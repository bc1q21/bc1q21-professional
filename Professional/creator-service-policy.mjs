import {NETWORK_PROFILES} from './network-profiles.mjs';
// Owner-approved disposable TEF destination, DEVELOPMENT REGTEST ONLY.
// Historical service output independently reproduced from this public key.
// Never use this record for production or any non-regtest transaction.
export const CREATOR_SERVICE_POLICY=Object.freeze({
 approved:true,network:NETWORK_PROFILES.regtest.id,
 genesis:NETWORK_PROFILES.regtest.genesis,
 id:'OWNER_APPROVED_TEF_DISPOSABLE_REGTEST_SERVICE_V1',
 key:Object.freeze({masterFingerprintHex:'e29ac13c',path:"m/84'/0'/0'/0/2",publicKeyHex:'03a82a699f1554465b9994bc60e6779a0433d2476ba894995b29032c6ebcde4057'})
});
