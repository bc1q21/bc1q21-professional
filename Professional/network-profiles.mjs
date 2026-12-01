// Public network identity only. No I/O, environment override or runtime switch.
const profile=(id,genesis,bitcoinNetwork,accountPaths)=>Object.freeze({
 id,genesis,bitcoinNetwork,accountPaths:Object.freeze(accountPaths)
});
export const NETWORK_PROFILES=Object.freeze({
 regtest:profile('regtest','0f9188f13cb7b2c71f2a335e3a4fc328bf5beb436012afca590b1a11466e2206','regtest',["m/84'/0'/0'","m/84'/1'/0'"]),
 mainnet:profile('mainnet','000000000019d6689c085ae165831e934ff763ae46a2a6c172b3f1b60a8ce26f','bitcoin',["m/84'/0'/0'"])
});
// M1 qualification only: no URL, storage value, environment or caller selects Mainnet.
export const ACTIVE_NETWORK_PROFILE=NETWORK_PROFILES.regtest;
export const ACTIVE_NETWORK=ACTIVE_NETWORK_PROFILE.id;
export const ACTIVE_GENESIS=ACTIVE_NETWORK_PROFILE.genesis;
export function networkProfile(id){
 if(!Object.hasOwn(NETWORK_PROFILES,id))throw Error('Unsupported Bitcoin network');
 return NETWORK_PROFILES[id];
}
function known(profile){
 if(!profile||networkProfile(profile.id)!==profile)throw Error('Untrusted Bitcoin network profile');
 return profile;
}
export function assertNetworkIdentity(record,profile=ACTIVE_NETWORK_PROFILE,{requireGenesis=true}={}){
 known(profile);
 if(!record||typeof record!=='object'||Array.isArray(record)||record.network!==profile.id||((requireGenesis||profile.id!=='regtest')&&record.genesis!==profile.genesis)||
    (record.genesis!==undefined&&record.genesis!==profile.genesis))throw Error('Bitcoin network/genesis mismatch');
 return profile;
}
// Historical public-only Regtest records did not all include a network envelope.
// Call only at explicitly identified legacy boundaries; never infer Mainnet.
export function assertRecordNetwork(record,{legacyRegtest=false}={}){
 if(legacyRegtest&&record&&typeof record==='object'&&!Array.isArray(record)&&record.network===undefined&&record.genesis===undefined&&ACTIVE_NETWORK==='regtest')return ACTIVE_NETWORK_PROFILE;
 return assertNetworkIdentity(record,ACTIVE_NETWORK_PROFILE,{requireGenesis:!(legacyRegtest&&ACTIVE_NETWORK==='regtest')});
}
export function assertAccountPath(path,profile=ACTIVE_NETWORK_PROFILE){
 known(profile);
 if(!profile.accountPaths.includes(path))throw Error('Account origin not supported by Bitcoin network profile');
 return path;
}
export function assertActiveEngine(engine){
 // Bundles and native modules have separate object identities; compare exact public values.
 const p=engine?.networkProfile;
 if(engine?.GENESIS!==ACTIVE_GENESIS||(p!==undefined&&JSON.stringify(p)!==JSON.stringify(ACTIVE_NETWORK_PROFILE)))throw Error('Engine network differs from pinned application');
}
export function activeBitcoinNetwork(bitcoin){return bitcoin.networks[ACTIVE_NETWORK_PROFILE.bitcoinNetwork];}

// Review candidate only. A service policy snapshot never authorizes Mainnet use.
// Hosted owner-only access must be enforced separately by the deployment boundary.
export const PRIVATE_MAINNET_BETA=Object.freeze({enabled:false,
 preferredService:'https://blockstream.info/api',alternativeService:'https://mempool.space/api',
 proposedPrincipalLimitSats:10000,proposedFundingLimitSats:25000,proposedMiningLimitSats:5000,
 limitsApproved:false});
export function requireHostedTransactionNetwork(){
 if(ACTIVE_NETWORK!=='regtest')throw Error('Mainnet transaction functionality is disabled pending owner qualification and protected release approval');
}
