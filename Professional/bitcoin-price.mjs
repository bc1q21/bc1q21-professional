// Public BTC/USD only. No wallet data, storage, credentials or provider fallback.
export const PRICE_ENDPOINT='https://api.coinbase.com/v2/exchange-rates?currency=BTC';
export const PRICE_FRESH_MS=20000,PRICE_STALE_MS=300000;
export function priceUnits(value){
 if(typeof value!=='string'||!/^\d{1,8}(?:\.\d{1,8})?$/.test(value))throw Error('Invalid BTC/USD price');
 const [whole,fraction='']=value.split('.'),n=BigInt(whole)*100000000n+BigInt(fraction.padEnd(8,'0'));
 if(n<1000n*100000000n||n>10000000n*100000000n)throw Error('BTC/USD price outside accepted range');
 return n;
}
export function priceState(quote,now=Date.now()){
 try{priceUnits(quote.usd);if(quote.source!==PRICE_ENDPOINT||!Number.isSafeInteger(quote.observedAt)||!Number.isSafeInteger(now))return 'unavailable';
 const age=now-quote.observedAt;return age<0||age>PRICE_STALE_MS?'unavailable':age<PRICE_FRESH_MS?'fresh':'stale';}catch{return 'unavailable';}
}
export function requireFreshPrice(quote,now=Date.now()){
 if(priceState(quote,now)!=='fresh')throw Error('A fresh BTC/USD price is unavailable. Use BTC or wait for automatic price refresh.');return quote.usd;
}
export async function fetchBitcoinPrice({fetcher=fetch,now=Date.now}={}){
 const r=await fetcher(PRICE_ENDPOINT,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('BTC/USD price service unavailable');const text=await r.text();if(text.length>100000)throw Error('Oversize price response');
 const data=JSON.parse(text);if(data?.data?.currency!=='BTC')throw Error('Unexpected price currency');const usd=data.data.rates?.USD;priceUnits(usd);
 // Observation time is retrieval time, not a market-tick timestamp supplied by Coinbase.
 const quote=Object.freeze({usd,source:PRICE_ENDPOINT,observedAt:now()});requireFreshPrice(quote,now());return quote;
}

// Optional customer-held record; not a market attestation or Bitcoin consensus fact.
export function validateGiftValuation(record,{txid,network,genesis,releases,now=Date.now()}){
 if(!record||Object.keys(record).sort().join(',')!=='format,genesis,network,observedAt,releases,source,totalSats,txid,usd'||record.format!=='professional-plan-valuation-v1'||record.txid!==txid||record.network!==network||record.genesis!==genesis)throw Error('Valuation belongs to another gift or network');
 priceUnits(record.usd);if(record.source!==PRICE_ENDPOINT||!Number.isSafeInteger(record.observedAt)||record.observedAt<1231006505000||record.observedAt>now)throw Error('Invalid valuation provenance');
 if(!Array.isArray(record.releases)||record.releases.length<1||record.releases.length>24||record.releases.length!==releases.length||!Number.isSafeInteger(record.totalSats)||record.totalSats!==releases.reduce((n,r)=>n+(r.valueSats??r.amountSats),0))throw Error('Valuation gift amounts differ');
 record.releases.forEach((r,i)=>{if(Object.keys(r).sort().join(',')!=='amountSats,date'||r.date!==releases[i].date||r.amountSats!==(releases[i].valueSats??releases[i].amountSats))throw Error('Valuation schedule differs');});return record;
}
export function historicalUSD(sats,record){
 if(!record||!Number.isSafeInteger(sats)||sats<0)return null;
 const cents=(BigInt(sats)*priceUnits(record.usd)*100n+5000000000000000n)/10000000000000000n;
 return '$'+(cents/100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+(cents%100n).toString().padStart(2,'0')+' USD';
}

// Public, optional financial provenance. This unkeyed checksum detects corruption,
// NOT an editor who recomputes it. It never authenticates a quote or authorizes BTC.
const quotePayload=(gift,usd,at)=>({format:'professional-link-valuation-v1',gift,usd,at,source:PRICE_ENDPOINT});
const encode64=text=>btoa(String.fromCharCode(...new TextEncoder().encode(text))).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const decode64=value=>{if(typeof value!=='string'||! /^[A-Za-z0-9_-]{1,512}$/.test(value))throw Error('Malformed valuation encoding');const text=new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(value.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));if(encode64(text)!==value)throw Error('Noncanonical valuation encoding');return text;};
export function recordedGiftURL(url,quote,digest){
 const u=new URL(url),gift=u.hash.startsWith('#')?new URLSearchParams(u.hash.slice(1)).get('gift'):null;
 if(u.origin!=='https://professional.bc1q21.com'||u.pathname!=='/recipient-gift-specific-prototype.html'||u.search||!gift||!/^[A-Za-z0-9_-]{48,3500}$/.test(gift)||new URLSearchParams(u.hash.slice(1)).getAll('gift').length!==1||typeof digest!=='function')throw Error('Invalid gift link for recorded valuation');
 priceUnits(quote.usd);if(quote.source!==PRICE_ENDPOINT||!Number.isSafeInteger(quote.observedAt)||quote.observedAt<1231006505000||quote.observedAt>Date.now())throw Error('Invalid original quote');
 const sum=digest(quotePayload(gift,quote.usd,quote.observedAt));if(!/^[a-f0-9]{64}$/.test(sum))throw Error('Invalid public checksum');
 u.hash='gift='+gift+'&value='+encode64(JSON.stringify([1,quote.usd,quote.observedAt,sum]));return u.href;
}
export function readRecordedGiftValue(params,{gift,txid,network,genesis,releases,digest,now=Date.now(),confirmationTime=null}){
 try{
  if(!params.has('value'))return {state:'missing',quote:null};
  if(params.getAll('value').length!==1||[...params.keys()].some(k=>!['gift','value'].includes(k)))throw Error('Ambiguous financial metadata');
  const a=JSON.parse(decode64(params.get('value')));if(!Array.isArray(a)||a.length!==4||a[0]!==1)throw Error('Unsupported valuation version');
  const [version,usd,at,sum]=a;priceUnits(usd);if(confirmationTime!==null&&(!Number.isSafeInteger(confirmationTime)||at>confirmationTime*1000+7200000))throw Error('Quote timestamp follows confirmation');if(!Number.isSafeInteger(at)||at<1231006505000||at>now||typeof sum!=='string'||!/^[a-f0-9]{64}$/.test(sum)||sum!==digest(quotePayload(gift,usd,at)))throw Error('Valuation checksum or fields differ');
  const record={format:'professional-plan-valuation-v1',network,genesis,txid,usd,observedAt:at,source:PRICE_ENDPOINT,totalSats:releases.reduce((n,r)=>n+r.valueSats,0),releases:releases.map(r=>({date:r.date,amountSats:r.valueSats}))};
  validateGiftValuation(record,{txid,network,genesis,releases,now});return {state:'recorded',quote:record};
 }catch{return {state:'invalid',quote:null,reason:'Original recorded valuation is invalid or unsupported. Bitcoin verification is separate.'};}
}

// Display-only money arithmetic. Historical samples may predate $1,000/BTC;
// current planning-price bounds and all Bitcoin/fee arithmetic remain unchanged.
function financialUnits(quote){
 if(quote?.kind!=='confirmation-estimate')return priceUnits(quote.usd);
 const value=quote.usd;if(typeof value!=='string'||!/^\d{1,8}(?:\.\d{1,8})?$/.test(value))throw Error('Invalid historical price');
 const [w,f='']=value.split('.'),n=BigInt(w)*100000000n+BigInt(f.padEnd(8,'0'));if(n<=0n||n>10000000n*100000000n)throw Error('Historical price outside bounds');return n;
}
export function valuationCents(sats,quote){if(!Number.isSafeInteger(sats)||sats<0)throw Error('Invalid public amount');return (BigInt(sats)*financialUnits(quote)*100n+5000000000000000n)/10000000000000000n;}
export function formatUSDCents(cents){const n=BigInt(cents);if(n<0n)throw Error('Negative USD');return '$'+(n/100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g,',')+'.'+(n%100n).toString().padStart(2,'0')+' USD';}
export const valuationUSD=(sats,quote)=>quote?formatUSDCents(valuationCents(sats,quote)):'Unavailable';
export function valuationRows(amounts,quote){
 if(!quote)return amounts.map(()=> 'Unavailable');if(!Array.isArray(amounts)||!amounts.length||amounts.length>24||amounts.some(n=>!Number.isSafeInteger(n)||n<0)||!Number.isSafeInteger(amounts.reduce((a,b)=>a+b,0)))throw Error('Invalid valuation amounts');
 const den=10000000000000000n,rate=financialUnits(quote),values=amounts.map((n,i)=>{const exact=BigInt(n)*rate*100n;return {i,cents:exact/den,remainder:exact%den};}),target=valuationCents(amounts.reduce((a,b)=>a+b,0),quote);
 let left=target-values.reduce((n,r)=>n+r.cents,0n);for(const r of [...values].sort((a,b)=>a.remainder===b.remainder?a.i-b.i:a.remainder>b.remainder?-1:1)){if(left===0n)break;r.cents++;left--;}
 if(left!==0n)throw Error('Valuation rounding differs');return values.map(r=>formatUSDCents(r.cents));
}
export const exchangeRateText=quote=>{if(!quote)return 'Unavailable';const [w,f]=quote.usd.split('.');return '$'+w.replace(/\B(?=(\d{3})+(?!\d))/g,',')+(f?'.'+f:'')+' / BTC';};
export const HISTORICAL_PRICE_ENDPOINT='https://mempool.space/api/v1/historical-price';
export function validateHistoricalPrice(data,referenceTime,{now=Date.now()}={}){
 if(!Number.isSafeInteger(referenceTime)||referenceTime<1231006505||referenceTime>Math.floor(now/1000)+7200)throw Error('Invalid historical reference time');
 if(!data||!Array.isArray(data.prices)||data.prices.length!==1)throw Error('Historical price unavailable');const p=data.prices[0];
 if(!p||!Number.isSafeInteger(p.time)||p.time<1231006505||p.time>referenceTime||referenceTime-p.time>8*86400||typeof p.USD!=='number'||!Number.isFinite(p.USD)||p.USD<=0||p.USD>10000000)throw Error('Historical sample unavailable or outside reference window');
 const usd=p.USD.toFixed(8).replace(/0+$/,'').replace(/\.$/,'');const quote={kind:'confirmation-estimate',usd,source:HISTORICAL_PRICE_ENDPOINT,referenceTime,sampledAt:p.time,observedAt:now};financialUnits(quote);return Object.freeze(quote);
}
export function historicalPriceClient({fetcher=fetch,now=Date.now,maxEntries=128}={}){
 const cache=new Map(),pending=new Map();let blockedUntil=0,active=0,totalRequests=0;const queue=[];
 const slot=signal=>new Promise((resolve,reject)=>{const start=()=>{if(signal?.aborted){reject(signal.reason||Error('Financial read cancelled'));release();return;}resolve();};if(active<3){active++;start();}else{const q={start,reject};queue.push(q);const abort=()=>{const i=queue.indexOf(q);if(i>=0){queue.splice(i,1);reject(signal.reason||Error('Financial read cancelled'));}};signal?.addEventListener('abort',abort,{once:true});q.start=()=>{signal?.removeEventListener('abort',abort);start();};}});
 function release(){if(queue.length)queue.shift().start();else active--;}
 async function get(referenceTime,{signal}={}){
  // Validate without a request; no provider/address/transaction identifier accepted.
  if(!Number.isSafeInteger(referenceTime)||referenceTime<1231006505||referenceTime>Math.floor(now()/1000)+7200)throw Error('Invalid historical reference time');
  const old=cache.get(referenceTime);if(old&&now()<old.until){if(old.error)throw Error(old.error);return old.quote;}
  if(signal?.aborted)throw signal.reason||Error('Financial read cancelled');if(now()<blockedUntil)throw Error('Historical price provider is temporarily rate limited');
  // Shared in-flight work belongs to its original context. A cancelled context
  // cannot populate cache; new contexts may safely retry on their next refresh.
  if(pending.has(referenceTime))return pending.get(referenceTime);if(pending.size>=32)throw Error('Historical read budget exhausted');
  const job=(async()=>{await slot(signal);try{
   if(++totalRequests>128)throw Error('Historical session request budget exhausted');const r=await fetcher(HISTORICAL_PRICE_ENDPOINT+'?currency=USD&timestamp='+referenceTime,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:signal?AbortSignal.any([signal,AbortSignal.timeout(8000)]):AbortSignal.timeout(8000)});
   if(r.status===429){const value=r.headers.get('retry-after'),delay=/^\d+$/.test(value||'')?Number(value)*1000:Date.parse(value)-now();blockedUntil=now()+Math.max(30000,Number.isFinite(delay)&&delay>0?delay:30000);throw Error('Historical price provider is temporarily rate limited');}
   if(!r.ok)throw Error('Historical price provider unavailable');let text='';if(r.body?.getReader){const reader=r.body.getReader(),decoder=new TextDecoder();let bytes=0;try{while(true){const {done,value}=await reader.read();if(done)break;bytes+=value.byteLength;if(bytes>100000)throw Error('Oversize historical response');text+=decoder.decode(value,{stream:true});}text+=decoder.decode();}finally{await reader.cancel().catch(()=>{});}}else{text=await r.text();if(text.length>100000)throw Error('Oversize historical response');}
   if(signal?.aborted)throw signal.reason||Error('Financial read cancelled');const quote=validateHistoricalPrice(JSON.parse(text),referenceTime,{now:now()});cache.set(referenceTime,{quote,until:now()+300000});return quote;
  }catch(e){if(!signal?.aborted)cache.set(referenceTime,{error:'Historical price currently unavailable',until:now()+30000});throw e;}finally{while(cache.size>maxEntries)cache.delete(cache.keys().next().value);release();}})();pending.set(referenceTime,job);try{return await job;}finally{if(pending.get(referenceTime)===job)pending.delete(referenceTime);}
 }
 return {get,clear(){cache.clear();},get retryAt(){return blockedUntil;},get requests(){return totalRequests;},get size(){return cache.size;}};
}

// Optional financial evidence only. Failure here must never gate Bitcoin spending.
export async function confirmedFinancialTime(network,raw,observation=null){
 if(typeof raw!=='string'||raw.length<20||raw.length>2000000||!/^(?:[a-f0-9]{2})+$/.test(raw))throw Error('Invalid financial transaction reference');const locktime=parseInt(raw.slice(-8).match(/../g).reverse().join(''),16);const o=observation||await network.observe(raw);if(o.state!=='CONFIRMED'||!/^[a-f0-9]{64}$/.test(o.blockHash)||!Number.isSafeInteger(o.confirmations)||o.confirmations<1||!Number.isSafeInteger(o.tip?.height))throw Error('Confirmation reference unavailable');
 const b=JSON.parse(await network.request('/block/'+o.blockHash));if(b.id!==o.blockHash||b.height!==o.tip.height-o.confirmations+1||!Number.isSafeInteger(b.timestamp)||b.timestamp<1231006505||o.blockTime!==null&&o.blockTime!==undefined&&o.blockTime!==b.timestamp||locktime>=500000000&&b.timestamp<=locktime)throw Error('Confirmation timestamp differs');
 if(await network.request('/blocks/tip/hash')!==o.tip.hash)throw Error('Confirmation changed during financial read');return {time:b.timestamp,blockHash:o.blockHash,height:b.height};
}
