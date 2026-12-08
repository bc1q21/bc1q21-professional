// Offline synthetic M2 checks. Never submit transactions or use customer data.
import test from 'node:test';import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PRICE_ENDPOINT,PRICE_FRESH_MS,PRICE_STALE_MS,fetchBitcoinPrice,priceState,requireFreshPrice} from './bitcoin-price.mjs';
import {validateFeeRates,fetchFeeQuote,feeDecision,FEE_FRESH_MS,reviewedFeeContext} from './bitcoin-fees.mjs';
import {usdToSats,satsToUsdEntry} from './planner-amounts.mjs';
import {ACTIVE_NETWORK,ACTIVE_GENESIS,NETWORK_PROFILES} from './network-profiles.mjs';
import {transactionNetwork} from './browser-transaction-network.mjs';
import {prepareBeneficiaryClaim} from './beneficiary-browser-engine.mjs';
const now=1800000000000,source='https://independent.invalid',quote={usd:'80000',source:PRICE_ENDPOINT,observedAt:now};
const rates={'6':7.1,'12':3.2};
const fee=()=>({network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,source,observedAt:now,status:'fresh',estimate:validateFeeRates(rates)});
test('price request has exact endpoint, no credentials/referrer, bounded response and validated currency',async()=>{
 let calls=0;const result=await fetchBitcoinPrice({now:()=>now,fetcher:async(url,o)=>{
  calls++;assert.equal(url,PRICE_ENDPOINT);assert.equal(o.method,'GET');assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');assert.equal(o.referrerPolicy,'no-referrer');assert.equal(o.cache,'no-store');assert(o.signal);return {ok:true,text:async()=>JSON.stringify({data:{currency:'BTC',rates:{USD:'91234.5678'}}})};}});
 assert.equal(calls,1);assert.equal(result.usd,'91234.5678');assert.equal(result.observedAt,now);assert(Object.isFrozen(result));
 for(const body of ['{','x'.repeat(100001),JSON.stringify({data:{currency:'ETH',rates:{USD:'80000'}}}),...['0','NaN','Infinity','1e5','-10000','10000001','999',80000,null].map(USD=>JSON.stringify({data:{currency:'BTC',rates:{USD}}}))]){
  await assert.rejects(fetchBitcoinPrice({now:()=>now,fetcher:async()=>({ok:true,text:async()=>body})}));
 }
 await assert.rejects(fetchBitcoinPrice({fetcher:async()=>({ok:false,status:429})}));
 await assert.rejects(fetchBitcoinPrice({fetcher:async()=>{throw Error('timeout');}}));
});
test('prices have exact fresh/stale/unavailable boundaries and cannot use stale/future values for new conversion',()=>{
 assert.equal(priceState(null,now),'unavailable');assert.equal(priceState(quote,now),'fresh');
 assert.equal(priceState(quote,now+PRICE_FRESH_MS-1),'fresh');assert.equal(priceState(quote,now+PRICE_FRESH_MS),'stale');
 assert.equal(priceState(quote,now+PRICE_STALE_MS),'stale');assert.equal(priceState(quote,now+PRICE_STALE_MS+1),'unavailable');
 for(const t of [now-1,now+PRICE_FRESH_MS,now+PRICE_STALE_MS+1])assert.throws(()=>requireFreshPrice(quote,t));
 assert.throws(()=>requireFreshPrice({...quote,source:'https://unapproved.invalid'},now));
});
test('USD conversions require explicit validated prices and retain synthetic decimal rounding and round trips',()=>{
 assert.throws(()=>usdToSats('80'));assert.throws(()=>satsToUsdEntry(100000));
 assert.equal(usdToSats('80.0016','80000'),100002);assert.equal(usdToSats('0.0004','80000'),1);
 for(const price of ['1000','80000','91234.5678','10000000'])for(const sats of [1,546,100002,100000001,2100000000000000])assert.equal(usdToSats(satsToUsdEntry(sats,price),price),sats);
});
test('fee responses reject coercion, invalid targets and ceiling violations while preserving 2 sat/vB floor',()=>{
 assert.deepEqual(validateFeeRates(rates),{success:true,normal:{sat_vb:8},low_priority:{sat_vb:4}});
 assert.equal(validateFeeRates({'6':1,'12':1}).normal.sat_vb,2);
 for(const bad of [null,[],{}, {'6':'7','12':3},{'6':true,'12':1},{'6':Infinity,'12':1},{'6':0,'12':1},{'6':1000.01,'12':1},{'6':2,'12':3},{'6':1.1,'12':1.9}])assert.throws(()=>validateFeeRates(bad));
});
test('fee decision binds network, provider and freshness; unavailable data is only an explicit Regtest fallback',async()=>{
 let calls=0;const q=await fetchFeeQuote({source,now:()=>now,request:async p=>{calls++;assert.equal(p,'/fee-estimates');return JSON.stringify(rates);}});
 assert.equal(calls,1);assert.equal(feeDecision(q,{source,now}).rate,8);
 for(const t of [now-1,now+FEE_FRESH_MS])assert.equal(feeDecision(q,{source,now:t}).status,'regtest-fallback');
 assert.throws(()=>feeDecision({...q,genesis:NETWORK_PROFILES.mainnet.genesis},{source,now}),/network/);
 assert.throws(()=>feeDecision(q,{source:'https://other.invalid',now}),/provider/);
 assert.throws(()=>feeDecision({...q,estimate:{...q.estimate,success:false}},{source,now}));
 assert.throws(()=>feeDecision({...q,estimate:{normal:{sat_vb:'8'},low_priority:{sat_vb:4}}},{source,now}));
 for(const request of [async()=>{throw Error('HTTP 429');},async()=>'{',async()=>JSON.stringify({'6':-1,'12':1})]){
  const unavailable=await fetchFeeQuote({source,request,now:()=>now});const d=feeDecision(unavailable,{source,now});assert.equal(d.status,'regtest-fallback');assert.equal(d.estimate,null);assert.equal(d.rate,2);
 }
});
test('fee lookup cannot cross a wrong service genesis or expose a POST transport',async()=>{
 const calls=[],net=transactionNetwork({url:source,engine:{GENESIS:ACTIVE_GENESIS},applicationOrigin:'https://app.invalid',fetcher:async(url,o)=>{calls.push([url,o.method]);return {ok:true,text:async()=>NETWORK_PROFILES.mainnet.genesis};}});
 await assert.rejects(net.estimateFees(),/genesis/);assert.deepEqual(calls,[[source+'/block-height/0','GET']]);
});
function claimFixture(){
 const key={publicKeyHex:'02'+'11'.repeat(32),path:"m/84'/1'/0'/1/0",masterFingerprintHex:'12345678'},r={txid:'aa'.repeat(32),vout:0,key,locktime:1000,rawTransactionHex:'00'};
 const engine={deriveRecoveryPublicKeys:()=>({recipient:[key],destination:key}),keyScript:()=> '0014'+'11'.repeat(20),verifyRecoveredFunding:()=>{},prepareRecoveredClaim:o=>({rate:o.rate,unsignedPsbtBase64:'synthetic-rate-'+o.rate,inputs:o.releases})};
 let estimates=0;const network={url:source,tip:async()=>({height:10,hash:'bb'.repeat(32),mediantime:1001}),request:async p=>p.endsWith('/hex')?'00':JSON.stringify(p.endsWith('/outspends')?[{spent:false}]:p.startsWith('/block/')?{in_best_chain:true}:{confirmed:true,block_height:9,block_hash:'cc'.repeat(32)}),estimateFees:async()=>{estimates++;return {...fee(),observedAt:Date.now()};}};
 return {args:{engine,network,account:{},releases:[r]},estimates:()=>estimates};
}
test('beneficiary fetches fresh fees once; authorization and signed-transaction rechecks keep reviewed rate',async()=>{
 const f=claimFixture();let status;const p=await prepareBeneficiaryClaim({...f.args,onFee:d=>{status=d.status;}});assert.equal(p.rate,8);assert.equal(status,'fresh');assert.equal(f.estimates(),1);
 f.args.network.estimateFees=async()=>{throw Error('must not reprice reviewed transaction');};
 const unchanged=await prepareBeneficiaryClaim({...f.args,reviewedRate:p.rate});assert.deepEqual(unchanged,p);
 for(const reviewedRate of [0,1001,NaN,'8'])await assert.rejects(prepareBeneficiaryClaim({...f.args,reviewedRate}));
});
test('creator reviewed fee context retains snapshot; live funding refresh never replaces reviewed rate',()=>{
 const prepared={rate:8,feeEstimate:validateFeeRates(rates)};assert.deepEqual(reviewedFeeContext(prepared),prepared);
 assert.throws(()=>reviewedFeeContext({rate:1001}));
 for(const file of ['creator-browser-jade.mjs','creator-browser-finish.mjs']){
  const text=readFileSync(new URL(file,import.meta.url),'utf8');assert.match(text,/includeFees:false/);assert.match(text,/reviewedFeeContext\(/);assert.doesNotMatch(text,/feeEstimate:(?:funding|f)\.feeEstimate/);
 }
 const text=readFileSync(new URL('beneficiary-browser.mjs',import.meta.url),'utf8');assert.match(text,/net\(\)\.url!==preparedService/);assert.match(text,/reviewedRate:p\.rate/);// Submission now captures the immutable reviewed claim rather than reading mutable UI state.
 assert.match(text,/const p=exactClaim\(\),receipt=signed/);assert.match(text,/releases:p\.releases,account:selectedAccount,network:service,engine:E,reviewedRate:p\.rate/);
});

// Step168.47C: exact advertised-tip classification; no real network calls.
import {stableChainRead} from './bitcoin-service-evidence.mjs';
import {readOperation} from './customer-background.mjs';
function p47Network(reply,readRetryState){const calls=[],tip='ab'.repeat(32);return {tip,calls,network:transactionNetwork({url:source,applicationOrigin:'https://app.invalid',engine:{GENESIS:ACTIVE_GENESIS,decodeTransaction:()=>({txid:'aa'.repeat(32)})},readRetryState,fetcher:async(url,opts)=>{assert.equal(opts.method,'GET');assert.equal(opts.credentials,'omit');calls.push(url);return reply(new URL(url).pathname,tip);}})};}
test('P47C only HTTP404 from the just-advertised tip block receives transient classification',async()=>{
 const s=p47Network((path,tip)=>new Response(path==='/block-height/0'?ACTIVE_GENESIS:path==='/blocks/tip/hash'?tip:'Block not found',{status:['/block-height/0','/blocks/tip/hash'].includes(path)?200:404}));
 await assert.rejects(s.network.tip(),e=>e.code==='TIP_BLOCK_UNAVAILABLE'&&e.status===404);assert.equal(s.calls.length,3);
 for(const path of ['/tx/'+'aa'.repeat(32)+'/hex','/block/'+'cd'.repeat(32),'/block/'+'cd'.repeat(32)+'/status'])await assert.rejects(s.network.request(path),e=>e.status===404&&e.code===undefined);
 const b=p47Network((path,tip)=>new Response(path==='/block-height/0'?ACTIVE_GENESIS:path==='/blocks/tip/hash'?tip:'Unavailable',{status:path.startsWith('/block/')?503:200}));await assert.rejects(b.network.tip(),e=>e.status===503&&e.code===undefined);
});
test('P47C one opted-in full read retries same advertised-tip failure once; defaults never retry404',async()=>{
 const failure=()=>Object.assign(Error('Bitcoin service HTTP404: Block not found'),{code:'TIP_BLOCK_UNAVAILABLE'});let attempts=0,retries=0;
 const run=async()=>{if(++attempts===1)throw failure();return 'fully verified';};assert.equal(await stableChainRead(run,()=>{throw Error('no detached pre-read');},{retryTipBlock:true,onRetry:()=>retries++}),'fully verified');assert.equal(attempts,2);assert.equal(retries,1);
 attempts=0;await assert.rejects(stableChainRead(run,()=>{}),e=>e.code==='TIP_BLOCK_UNAVAILABLE');assert.equal(attempts,1);
 attempts=0;await assert.rejects(stableChainRead(async()=>{attempts++;throw failure();},()=>{},{retryTipBlock:true}),e=>e.code==='TIP_BLOCK_UNAVAILABLE');assert.equal(attempts,2);
});
test('P47C nested existing chain recovery and outer tip recovery share a single complete-read allowance',async()=>{
 for(const order of ['chain-first','tip-first']){const retryState={remaining:1};let attempts=0;
  const body=async()=>{attempts++;if((order==='chain-first')===(attempts===1))throw Error('Chain changed during verification');throw Object.assign(Error('block unavailable'),{code:'TIP_BLOCK_UNAVAILABLE'});};
  await assert.rejects(stableChainRead(()=>stableChainRead(body,async()=>({hash:'ab'.repeat(32),height:10,mediantime:1000}),{retryState}),async()=>({hash:'ab'.repeat(32),height:10,mediantime:1000}),{retryState,retryTipBlock:true}));assert.equal(attempts,2);assert.equal(retryState.remaining,0);
 }
});
test('P47C revalidation consumes original request cap and timeout instead of allocating a new operation',async()=>{
 for(const kind of ['requests','time']){let clock=0,fetches=0,attempts=0;const op=readOperation({now:()=>clock,maxRequests:1,timeoutMs:100,fetcher:()=>{fetches++;return new Response('read');}});
  try{await assert.rejects(stableChainRead(async()=>{attempts++;await op.fetch('https://synthetic.invalid');if(kind==='time')clock=100;throw Object.assign(Error('block unavailable'),{code:'TIP_BLOCK_UNAVAILABLE'});},()=>{},{retryTipBlock:true,onRetry:()=>op.check()}),/budget/);assert.equal(fetches,1);assert(attempts<=2);}finally{op.cancel();}
 }
});
test('P47C unrelated404, malformed identity and changed context cannot use a transient retry',async()=>{
 for(const error of [Object.assign(Error('HTTP404'),{status:404}),Error('genesis mismatch'),Error('Invalid tip evidence')]){let n=0;await assert.rejects(stableChainRead(async()=>{n++;throw error;},()=>{},{retryTipBlock:true}));assert.equal(n,1);}
 let n=0;await assert.rejects(stableChainRead(async()=>{n++;throw Object.assign(Error('block unavailable'),{code:'TIP_BLOCK_UNAVAILABLE'});},()=>{},{retryTipBlock:true,onRetry:()=>{throw Object.assign(Error('Cancelled'),{name:'AbortError'});}}),{name:'AbortError'});assert.equal(n,1);
});
test('P47C nested spending observations cannot reset a consumed public retry allowance',async()=>{
 let hashReads=0,rawReads=0;const retryState={remaining:0};const s=p47Network((path,tip)=>{
  if(path==='/block-height/0')return new Response(ACTIVE_GENESIS);
  if(path==='/blocks/tip/hash')return new Response(++hashReads===1?tip:'ef'.repeat(32));
  if(path.startsWith('/block/'))return new Response(JSON.stringify({id:path.split('/')[2],height:10,mediantime:1000}));
  if(path.endsWith('/status'))return new Response(JSON.stringify({confirmed:false}));
  if(path.endsWith('/hex')){rawReads++;return new Response('00');}
  throw Error('Unexpected synthetic endpoint');
 },retryState);await assert.rejects(s.network.observe('00'),/Chain changed/);assert.equal(rawReads,1);assert.equal(retryState.remaining,0);
});
