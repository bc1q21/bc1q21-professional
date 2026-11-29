import bitcoin from 'bitcoinjs-lib';
import test from 'node:test';import assert from 'node:assert/strict';
import {MAINNET_SERVICE_CANDIDATE as candidate} from './mainnet-service-policy.mjs';
import {parseServiceConfiguration,serviceSnapshot,validateServiceSnapshot,mainnetServiceDestination,configSha256,approvedMainnetServiceDestination} from './shared-service-policy.mjs';
import {currentServiceDestination,candidateServicePolicyDigest} from './service-destination.mjs';
import {CREATOR_SERVICE_POLICY} from './creator-service-policy.mjs';
import {NETWORK_PROFILES,ACTIVE_NETWORK} from './network-profiles.mjs';
import {snapshotModule,prepareSharedRelease} from './prepare-shared-service-release.mjs';
const clone=x=>JSON.parse(JSON.stringify(x));
test('exact reviewed configuration independently produces Mainnet script and provenance',()=>{
 assert.deepEqual(validateServiceSnapshot(candidate),candidate);
 assert.equal(candidate.scriptPubKeyHex,bitcoin.address.toOutputScript(candidate.address,bitcoin.networks.bitcoin).toString('hex'));
 assert.equal(configSha256(candidate.source.configuration),candidate.source.configSha256);
 assert.equal(candidate.approved,false);assert.equal(candidate.ownershipVerified,false);
 assert.equal(Object.hasOwn(candidate,'key'),false);assert.equal(candidateServicePolicyDigest().length,64);
});
test('configuration is parsed as data, never evaluated',()=>{
 for(const text of ['',candidate.source.configuration+'alert(1);','// comment\n'+candidate.source.configuration,candidate.source.configuration.replace("';","' + evil;"),candidate.source.configuration.replace('window.','globalThis.'),candidate.source.configuration.replace('bc1q','bc1\\x71')])assert.throws(()=>parseServiceConfiguration(text));
});
test('wrong network, mixed case, unsupported script and bad checksum fail',()=>{
 for(const address of ['tb1qvqajk78h2tqvajyzy8ffgd3p7a693gem9gvk2x','bcrt1qvqajk78h2tqvajyzy8ffgd3p7a693gem9gvk2x',candidate.address.toUpperCase(),candidate.address.slice(0,-1)+(candidate.address.endsWith('q')?'p':'q'),candidate.address.slice(0,-1)+'!' ,'1BoatSLRHtKNngkdXEeobR76b53LETtpyT', 'bc1p'+'q'.repeat(58)])assert.throws(()=>mainnetServiceDestination(address));
});
test('substitution and malformed provenance cannot validate as the candidate',()=>{
 for(const [key,value] of [['address',candidate.address.slice(0,-1)+'!' ],['scriptPubKeyHex','0014'+'00'.repeat(20)],['network','regtest'],['approved',true],['ownershipVerified',true],['extra',true]]){const s=clone(candidate);s[key]=value;assert.throws(()=>validateServiceSnapshot(s));}
 for(const key of ['repository','path','commit','configuration','configSha256']){const s=clone(candidate);s.source[key]='invalid';assert.throws(()=>validateServiceSnapshot(s));}
 assert.throws(()=>serviceSnapshot({sourceCommit:candidate.source.commit,sourceText:candidate.source.configuration,expectedConfigSha256:'0'.repeat(64)}));
});
test('Mainnet policy remains unapproved and cannot override Regtest build',()=>{
 assert.equal(ACTIVE_NETWORK,'regtest');assert.equal(currentServiceDestination().policy,CREATOR_SERVICE_POLICY);
 assert.throws(()=>currentServiceDestination(NETWORK_PROFILES.mainnet));assert.equal(approvedMainnetServiceDestination(candidate).approval.method,'owner-reported-wallet-history');
 assert.equal(approvedMainnetServiceDestination(candidate).ownershipVerified,false);
 const changedText="window.BC1Q21_SERVICE_FEE_ADDRESS = '"+bitcoin.address.fromOutputScript(Buffer.from('0014'+'09'.repeat(20),'hex'),bitcoin.networks.bitcoin)+"';\n";
 const changed=serviceSnapshot({sourceCommit:candidate.source.commit,sourceText:changedText,expectedConfigSha256:configSha256(changedText)});
 assert.throws(()=>approvedMainnetServiceDestination(changed,{approved:true,method:'owner-reported-wallet-history',date:'2026-11-29',configSha256:changed.source.configSha256}),/bind/);
 const s=clone(candidate);s.approved=true;s.ownershipVerified=true;assert.throws(()=>approvedMainnetServiceDestination(s));
 assert(Object.isFrozen(candidate));assert(Object.isFrozen(candidate.source));
});
test('snapshot output is deterministic and does not grant approval or expose private identity',()=>{
 assert.equal(snapshotModule(candidate),snapshotModule(clone(candidate)));
 assert(!/privateKey|masterFingerprint|accountXpub/.test(snapshotModule(candidate)));
});

test('one synthetic address edit generates Retail SRI and Professional snapshot without approval',async()=>{
 const {prepareSharedContent}=await import('./prepare-shared-service-release.mjs');
 const bitcoin=(await import('bitcoinjs-lib')).default;
 const {createHash}=await import('node:crypto');
 const address=bitcoin.address.fromOutputScript(Buffer.from('0014'+'01'.repeat(20),'hex'),bitcoin.networks.bitcoin);
 const sourceText=`window.BC1Q21_SERVICE_FEE_ADDRESS = '${address}';\n`;
 const html='<script type="text/javascript" src="service-fee-address.js" integrity="sha384-AAAA" crossorigin="anonymous"></script>';
 const result=prepareSharedContent({sourceCommit:'1'.repeat(40),sourceText,expectedConfigSha256:configSha256(sourceText),html});
 assert.equal(result.snapshot.address,address);assert.equal(result.snapshot.approved,false);
 assert.equal(result.snapshot.scriptPubKeyHex,'0014'+'01'.repeat(20));
 assert.equal(result.sri,'sha384-'+createHash('sha384').update(sourceText).digest('base64'));
 assert(result.files['retail/Frontend/index.html'].includes(result.sri));
 assert(result.files['professional/Professional/mainnet-service-policy.mjs'].includes(address));
 assert.throws(()=>prepareSharedContent({sourceCommit:'1'.repeat(40),sourceText,expectedConfigSha256:configSha256(sourceText),html:html+html}));
 assert.throws(()=>prepareSharedContent({sourceCommit:'1'.repeat(40),sourceText,expectedConfigSha256:configSha256(sourceText),html:'<script src="service-fee-address.js"></script>'}));
});
test('address-only service record cannot be injected into active Regtest transactions',async()=>{
 const {verifyAddressServiceRecord,currentServiceRecord}=await import('./service-destination.mjs');
 const {keyScript}=await import('./lifecycle/public-model.mjs');
 const before=JSON.stringify(currentServiceRecord());
 assert.throws(()=>verifyAddressServiceRecord({kind:'mainnet-address-script',address:candidate.address,scriptPubKeyHex:candidate.scriptPubKeyHex,policyDigest:candidateServicePolicyDigest()}));
 assert.throws(()=>keyScript({kind:'mainnet-address-script',scriptPubKeyHex:candidate.scriptPubKeyHex}));
 assert.equal(JSON.stringify(currentServiceRecord()),before);
});
test('Regtest service approval, identity and key metadata checks remain mandatory',async()=>{
 const {validateRegtestServicePolicy}=await import('./service-destination.mjs');
 assert.equal(validateRegtestServicePolicy(CREATOR_SERVICE_POLICY),CREATOR_SERVICE_POLICY);
 for(const [key,value] of [['approved',false],['genesis','0'.repeat(64)],['network','mainnet'],['id','']]){const p=clone(CREATOR_SERVICE_POLICY);p[key]=value;assert.throws(()=>validateRegtestServicePolicy(p));}
 for(const [key,value] of [['path',"m/84'/1'/0'/0/2"],['publicKeyHex','00'.repeat(33)],['masterFingerprintHex','invalid']]){const p=clone(CREATOR_SERVICE_POLICY);p.key[key]=value;assert.throws(()=>validateRegtestServicePolicy(p));}
});

test('preparation rejects misleading HTML attributes, duplicate attributes and base URLs',async()=>{
 const {prepareSharedContent}=await import('./prepare-shared-service-release.mjs');
 const tag='<script type="text/javascript" src="service-fee-address.js" integrity="sha384-AAAA" crossorigin="anonymous"></script>';
 const args={sourceCommit:candidate.source.commit,sourceText:candidate.source.configuration,expectedConfigSha256:candidate.source.configSha256};
 for(const html of [tag.replace(' src=',' data-src='),tag.replace(' integrity=',' data-integrity='),tag.replace(' src=',' src="evil.js" src='),tag.replace(' integrity=',' integrity="sha384-BBBB" integrity='),'<base href="https://invalid.example/">'+tag])assert.throws(()=>prepareSharedContent({...args,html}));
});
test('preparation cannot bless modified frozen inputs by generating fresh output hashes',async()=>{
 const {verifyPreparationGuards}=await import('./prepare-service-browser-artifacts.mjs');
 const {createHash}=await import('node:crypto');const content='accepted synthetic source';
 const guards={'Professional/example.mjs':createHash('sha256').update(content).digest('hex')};
 verifyPreparationGuards(guards,()=>content);
 assert.throws(()=>verifyPreparationGuards(guards,()=>content+' modified'),/Unreviewed preparation input/);
 assert.throws(()=>verifyPreparationGuards({},()=>content));
 assert.throws(()=>verifyPreparationGuards({'Professional/../outside':Object.values(guards)[0]},()=>content));
});
