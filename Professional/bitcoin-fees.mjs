// Independent-service estimate metadata stays outside exact transaction requests.
import {ACTIVE_NETWORK,ACTIVE_GENESIS,assertNetworkIdentity} from './network-profiles.mjs';
export const FEE_FRESH_MS=60000;
export function validateFeeRates(rates){
 if(!rates||typeof rates!=='object'||Array.isArray(rates))throw Error('Invalid fee response');
 for(const k of ['6','12'])if(typeof rates[k]!=='number'||!Number.isFinite(rates[k])||rates[k]<=0||rates[k]>1000)throw Error('Invalid fee rate');
 if(rates['12']>rates['6'])throw Error('Inconsistent fee targets');
 const normal=Math.max(2,Math.ceil(rates['6'])),low=Math.ceil(rates['12']);
 if(low>normal)throw Error('Inconsistent fee targets');
 return {success:true,normal:{sat_vb:normal},low_priority:{sat_vb:low}};
}
export async function fetchFeeQuote({request,source,now=Date.now}){
 try{const estimate=validateFeeRates(JSON.parse(await request('/fee-estimates')));return {network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,source,observedAt:now(),estimate,status:'fresh'};}
 catch{return {network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,source,observedAt:now(),estimate:null,status:'unavailable'};}
}
export function feeDecision(quote,{source,now=Date.now()}={}){
 assertNetworkIdentity(quote);if(typeof source!=='string'||quote.source!==source)throw Error('Fee provider changed; fresh verification required');
 const age=now-quote.observedAt;
 if(quote.status==='fresh'&&Number.isSafeInteger(quote.observedAt)&&Number.isSafeInteger(now)&&age>=0&&age<FEE_FRESH_MS){
  const e=quote.estimate;if(e?.success!==true)throw Error('Invalid fee estimate snapshot');
  const estimate=validateFeeRates({'6':e?.normal?.sat_vb,'12':e?.low_priority?.sat_vb});
  return {estimate,rate:estimate.normal.sat_vb,status:'fresh'};
 }
 if(ACTIVE_NETWORK!=='regtest')throw Error('Fresh independent fee estimate required');
 return {estimate:null,rate:2,status:'regtest-fallback'};
}
export function reviewedFeeContext(prepared){
 if(!Number.isSafeInteger(prepared?.rate)||prepared.rate<1||prepared.rate>1000)throw Error('Invalid reviewed fee rate');
 return {rate:prepared.rate,feeEstimate:prepared.feeEstimate??null,...(prepared.legacyQuote===true?{legacyQuote:true}:{})};
}
