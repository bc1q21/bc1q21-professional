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
