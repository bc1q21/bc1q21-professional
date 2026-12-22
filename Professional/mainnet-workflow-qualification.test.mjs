// Synthetic in-memory Mainnet graph and mocked HTTP only; never a live provider check.
import test from 'node:test';import assert from 'node:assert/strict';import bitcoin from 'bitcoinjs-lib';import{readFileSync}from'node:fs';
import{syntheticPublicKey,signSyntheticHash}from'./fixtures/public-synthetic-wallet.mjs';
import{load,funded,creation}from'./test-support/mainnet-qualification-fixture.mjs';
const url='https://blockstream.info/api';
test('synthetic enabled Mainnet creator verifies genesis, exact funding, fresh fees and canonical signed outputs',async()=>{const f=await funded(),{prepared,signed}=await creation(f);assert.equal(f.E.ACTIVE_NETWORK,'mainnet');assert.equal(f.E.PRIVATE_MAINNET_BETA.enabled,true);assert.match(f.engine.address(f.registration.wallet.creator),/^bc1q/);assert.equal(prepared.principalSats,30000);assert.equal(prepared.feeSats,536);assert.equal(prepared.wallet.service.address,'bc1qvqajk78h2tqvajyzy8ffgd3p7a693gem9gvk2x');assert.equal(f.engine.decodeTransaction(signed.rawTransactionHex).txid,signed.txid);assert(f.s.requests.every(r=>r.method==='GET'));});
test('Mainnet funding rejects wrong genesis before address queries and rejects substituted funding values',async()=>{for(const opts of [{wrongGenesis:true},{badValue:true},{feeUnavailable:true}]){const f=await funded(opts);await assert.rejects(()=>creation(f));if(opts.wrongGenesis)assert(!f.s.requests.some(r=>r.path.includes('/address/')));assert(!f.s.requests.some(r=>r.method==='POST'));}});
test('Mainnet beneficiary verifies scripts/maturity, prepares and signs exact unrestricted same-wallet payout',async()=>{const f=await funded(),{prepared,signed}=await creation(f),m=f.E.recoveryManifest(prepared,signed.rawTransactionHex),releases=m.releases.map(r=>({...r,txid:m.creatorTxid,rawTransactionHex:m.creatorRawHex,id:m.creatorTxid+':'+r.vout})),network=f.E.transactionNetwork({url,engine:f.engine,fetcher:f.s.fetcher});const claim=await f.E.prepareBeneficiaryClaim({releases:[releases[0]],account:f.account,network,engine:f.engine});assert.equal(claim.payoutSats,9602);assert.equal(claim.feeSats,398);assert.equal(claim.destinationScriptHex,f.E.keyScript(f.E.deriveRecoveryPublicKeys(f.account,1).destination));const psbt=bitcoin.Psbt.fromBase64(claim.unsignedPsbtBase64);psbt.signInput(0,{publicKey:syntheticPublicKey(1,0),sign:h=>signSyntheticHash(1,0,h)});const result=f.E.finalizeRecoveredClaim(claim,psbt.toBase64());assert.equal(bitcoin.Transaction.fromHex(result.rawTransactionHex).locktime,releases[0].locktime);f.s.setMtp(releases[0].locktime);await assert.rejects(()=>f.E.prepareBeneficiaryClaim({releases:[releases[0]],account:f.account,network,engine:f.engine}),/immature/);});
test('synthetic submission transport sends exact reviewed bytes once and uncertain sends never retry',async()=>{for(const postFailure of [false,true]){const f=await funded({postFailure}),{signed}=await creation(f);f.s.raws.delete(signed.txid);const network=f.E.transactionNetwork({url,engine:f.engine,fetcher:f.s.fetcher}),state={network:'mainnet',genesis:f.E.GENESIS};let revalidated=0;const send=()=>network.submit({raw:signed.rawTransactionHex,state,revalidate:async()=>{revalidated++;}});if(postFailure)await assert.rejects(send,/uncertain/);else assert.equal((await send()).state,'MEMPOOL OBSERVED');await assert.rejects(send,/already attempted/);assert.equal(revalidated,1);assert.equal(f.s.requests.filter(r=>r.method==='POST').length,1);}});
test('Mainnet fees reject stale/provider/genesis substitution and reviewed fees remain exact',async()=>{const f=await funded(),{prepared,verified}=await creation(f);for(const q of [{...verified.feeQuote,observedAt:0},{...verified.feeQuote,source:'https://other.invalid'},{...verified.feeQuote,genesis:'00'.repeat(32)}])assert.throws(()=>f.E.feeDecision(q,{source:url}));assert.deepEqual(f.E.reviewedFeeContext(prepared),{rate:2,feeEstimate:prepared.feeEstimate});});
test('offline public test-vector backup reproduces Mainnet account without hardware or hosted services',async()=>{const E=await load(),w=new E.OfflineGiftWallet(Array(11).fill('abandon').concat('about').join(' '));try{const output=w.publicAccounts();assert.equal(output.network,'mainnet');assert.equal(output.genesis,E.GENESIS);assert.equal(output.accounts.length,1);assert.equal(output.accounts[0].accountPath,"m/84'/0'/0'");const known=JSON.parse(readFileSync(new URL('./independent-recovery/synthetic-public-vector.json',import.meta.url)));assert.deepEqual(output.accounts[0],known.accounts[0]);assert(!/privateKey|mnemonic|recoveryWords/.test(JSON.stringify(output)));}finally{w.destroy();}});

test('public walkthrough reflects live consent and retains all five working entry links',()=>{
 const page=readFileSync(new URL('./customer-walkthrough.html',import.meta.url),'utf8');
 assert.match(page,/Live Bitcoin — real funds/);
 assert.match(page,/exact transaction for 15 minutes/);
 assert.match(page,/fresh checks before automatic submission/);
 assert.doesNotMatch(page,/regtest|five minutes|Mainnet remains disabled|session-progress/i);
 assert.equal((page.match(/<article class="step">/g)||[]).length,5);
 for(const path of ['index.html','retail-mirror/index.html','funding-workspace.html','jade-signing-workspace.html','finish-workspace.html']){
  assert.ok(page.includes('href="./'+path+'"'),path);
  assert.ok(readFileSync(new URL('./'+path,import.meta.url)).length>0,path);
 }
});
test('hosted pages retain active entry scripts without obsolete lab blocks or diagnostic link',()=>{
 for(const [file,entry] of [['funding-workspace.html','creator-browser-funding.mjs'],['jade-signing-workspace.html','creator-workspace-route.mjs'],['finish-workspace.html','creator-browser-finish.mjs'],['recipient-gift-specific-prototype.html','beneficiary-browser.mjs']]){
  const page=readFileSync(new URL('./'+file,import.meta.url),'utf8');
  assert.ok(page.includes('src="./'+entry+'"'),file);
  assert.ok(page.includes('src="./browser-integration/creator-browser.bundle.js"'),file);
  assert.doesNotMatch(page,/legacy-lab-scripts|application\/x-professional-legacy-|professional-verification-diagnostic\.html/);
 }
});
test('obsolete recipient signing links redirect without starting creator signing',async()=>{
 const route=readFileSync(new URL('./creator-workspace-route.mjs',import.meta.url),'utf8');
 assert.match(route,/else await import\('\.\/creator-browser-jade\.mjs'\)/);
 for(const hash of ['#recipient-claim-review','#recipient-claim-recovery=old','#recipient-claim-preflight=old']){
  let destination;
  globalThis.location={hash,replace(url){destination=url;}};
  try{await import('data:text/javascript,'+encodeURIComponent(route)+'#'+encodeURIComponent(hash));}
  finally{delete globalThis.location;}
  assert.equal(destination,'./recipient-gift-specific-prototype.html');
 }
});

test('24-release gift retains independent recovery while browser Jade claims accept eight and reject nine',async()=>{const f=await funded({count:24}),{prepared,signed}=await creation(f),m=f.E.recoveryManifest(prepared,signed.rawTransactionHex),releases=m.releases.map(r=>({...r,txid:m.creatorTxid,rawTransactionHex:m.creatorRawHex,id:m.creatorTxid+':'+r.vout})),network=f.E.transactionNetwork({url,engine:f.engine,fetcher:f.s.fetcher});assert.equal(releases.length,24);const args={account:f.account,network,engine:f.engine};const claim=await f.E.prepareBeneficiaryClaim({...args,releases:releases.slice(0,8)});assert.equal(claim.releases.length,8);const count=f.s.requests.length;await assert.rejects(f.E.prepareBeneficiaryClaim({...args,releases:releases.slice(0,9)}),/no more than eight/);assert.equal(f.s.requests.length,count);const recovered=f.E.prepareRecoveredClaim({network:'mainnet',genesis:f.E.GENESIS,creatorTxid:m.creatorTxid,creatorRawHex:m.creatorRawHex,releases:m.releases,destinationScriptHex:f.E.keyScript(f.E.deriveRecoveryPublicKeys(f.account,1).destination),destinationAccount:f.account,rate:2});assert.equal(recovered.releases.length,24);});
