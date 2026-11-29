// Mainnet profile exists ONLY in an in-memory synthetic module graph; no RPC/network.
import test from 'node:test';import assert from 'node:assert/strict';
import {build} from 'esbuild';import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';import {createRequire} from 'node:module';
import bitcoin from 'bitcoinjs-lib';
import {PUBLIC_SYNTHETIC_ACCOUNT,syntheticPublicKey,signSyntheticHash} from './fixtures/public-synthetic-wallet.mjs';
import {ACTIVE_NETWORK} from './network-profiles.mjs';
const root=fileURLToPath(new URL('./',import.meta.url));
const load=async(denyCurrentApproval=false)=>{
 const r=await build({stdin:{contents:"export * from './lifecycle/public-model.mjs';export * from './creator-wallet-setup.mjs';export * from './public-date-planner.mjs';export * from './network-profiles.mjs';export * from './lifecycle/jade-signed-return.mjs';",resolveDir:root},bundle:true,write:false,format:'cjs',platform:'node',target:'es2022',nodePaths:[root+'browser-integration/node_modules'],plugins:[{name:'synthetic-mainnet-only',setup(b){b.onLoad({filter:/[/\\]mainnet-service-policy\.mjs$/},args=>({contents:readFileSync(args.path,'utf8').replace(/(MAINNET_SERVICE_APPROVAL=Object\.freeze\(\{\s*"?approved"?:\s*)true/,(_,prefix)=>prefix+(denyCurrentApproval?'false':'true')),loader:'js'}));b.onLoad({filter:/[/\\]network-profiles\.mjs$/},args=>({contents:readFileSync(args.path,'utf8').replace('ACTIVE_NETWORK_PROFILE=NETWORK_PROFILES.regtest','ACTIVE_NETWORK_PROFILE=NETWORK_PROFILES.mainnet'),loader:'js'}));}}]});
 const m={exports:{}};new Function('require','module','exports',r.outputFiles[0].text)(createRequire(import.meta.url),m,m.exports);return m.exports;
};
function setup(E){
 const account={accountXpub:PUBLIC_SYNTHETIC_ACCOUNT.xpub,accountPath:PUBLIC_SYNTHETIC_ACCOUNT.origin,masterFingerprintHex:PUBLIC_SYNTHETIC_ACCOUNT.fingerprint};
 const plan=E.createPublicPlan({btc:'0.00030000',count:3,period:'monthly',start:'2030-01-02'}),registration=E.assembleGiftWallet({account,plan});
 const funding=new bitcoin.Transaction();funding.addInput(Buffer.alloc(32,17),0);funding.addOutput(Buffer.from(E.keyScript(registration.wallet.creator),'hex'),100000);
 const options={network:E.ACTIVE_NETWORK,genesis:E.GENESIS,plan,wallet:registration.wallet,utxos:[{txid:funding.getId(),vout:0,valueSats:100000,scriptPubKeyHex:E.keyScript(registration.wallet.creator),fundingTxHex:funding.toHex()}],discovery:registration.discovery};
 const creation=E.prepareBetaCreation(options),psbt=bitcoin.Psbt.fromBase64(creation.unsigned.unsignedPsbtBase64);
 psbt.signInput(0,{publicKey:syntheticPublicKey(0,0),sign:h=>signSyntheticHash(0,0,h)});
 const final=E.finalizeCreation(creation,psbt.toBase64()),manifest=E.recoveryManifest(creation,final.rawTransactionHex);
 return {account,plan,registration,options,creation,final,manifest};
}
test('isolated Mainnet graph creates and verifies exact creator transaction; active build remains Regtest',async()=>{
 const E=await load(),f=setup(E);assert.equal(E.ACTIVE_NETWORK,'mainnet');assert.equal(ACTIVE_NETWORK,'regtest');
 assert.equal(f.creation.intent.genesis,E.GENESIS);assert.equal(f.creation.unsigned.genesis,E.GENESIS);
 assert.equal(f.registration.wallet.service.kind,'mainnet-address-script');assert.equal(Object.hasOwn(f.registration.wallet.service,'path'),false);
 const body={format:'professional-offline-signing-request-v1',network:'mainnet',genesis:E.GENESIS,revision:0,...f.creation},request={...body,requestDigest:E.digest(body)};
 assert.equal(E.verifyJadeRequest(request,request.requestDigest).kind,'create');
 for(const patch of [{network:'regtest'},{genesis:'0'.repeat(64)}])assert.throws(()=>E.prepareBetaCreation({...f.options,...patch}));
 const {network,genesis,...missing}=f.options;assert.throws(()=>E.prepareBetaCreation(missing));
});
test('funded historic gift recovery is independent of current fee destination and exact signatures stay bound',async()=>{
 const E=await load(),f=setup(E),m=JSON.parse(JSON.stringify(f.manifest));
 const tx=bitcoin.Transaction.fromHex(m.creatorRawHex),oldScript='0014'+'04'.repeat(20);
 tx.outs[m.releases.length].script=Buffer.from(oldScript,'hex');m.creatorRawHex=tx.toHex();m.creatorTxid=tx.getId();
 m.wallet.service={kind:'mainnet-address-script',address:bitcoin.address.fromOutputScript(Buffer.from(oldScript,'hex'),bitcoin.networks.bitcoin),scriptPubKeyHex:oldScript,policyDigest:'05'.repeat(32)};
 const {digest,...body}=m;m.digest=E.digest(body);E.validateRecovery(m,m.digest);
 assert.throws(()=>E.prepareBetaCreation({...f.options,wallet:m.wallet}));
 const claim=E.prepareClaim({network:'mainnet',genesis:E.GENESIS,manifest:m,releaseNumbers:[1,2],destinationScriptHex:E.keyScript(f.registration.wallet.change),rate:2});
 const signed=bitcoin.Psbt.fromBase64(claim.unsignedPsbtBase64);for(let i=0;i<2;i++)signed.signInput(i,{publicKey:syntheticPublicKey(1,i),sign:h=>signSyntheticHash(1,i,h)});
 const before=signed.toBase64(),final=E.finalizeClaim(claim,before);assert.equal(final.feeSats,claim.feeSats);assert.equal(signed.toBase64(),before);
 const bad=bitcoin.Psbt.fromBase64(before);bad.data.globalMap.unsignedTx.tx.outs[0].value--;assert.throws(()=>E.finalizeClaim(claim,bad.toBase64()));
 assert.throws(()=>E.prepareRecoveredClaim({...claim,network:'regtest'}));
 const denied=await load(true);assert.throws(()=>denied.assembleGiftWallet({account:f.account,plan:f.plan}));
 denied.validateRecovery(m,m.digest);assert.equal(denied.finalizeClaim(claim,before).txid,final.txid);
 const wrongOrigin={...claim,releases:claim.releases.map(r=>({...r,key:{...r.key,path:r.key.path.replace("m/84'/0'/","m/84'/1'/")}}))};assert.throws(()=>E.prepareRecoveredClaim(wrongOrigin));
});
