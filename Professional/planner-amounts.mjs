// Professional public-only UI calculations. No wallet, price API or signing.
import {btcToSats,satsToBtc,publicScheduleDates,validatePublicPlan,validateNewGiftPlan,createPublicPlan} from './public-date-planner.mjs';
import {priceUnits} from './bitcoin-price.mjs';

export function usdToSats(value,price){
 if(typeof value!=='string'||value.length>40||!/^(?:0|[1-9]\d*)(?:\.\d{1,8})?$/.test(value))throw Error('Enter a positive USD amount with at most eight decimal places.');
 const [whole,fraction='']=value.split('.'),units=BigInt(whole)*100000000n+BigInt(fraction.padEnd(8,'0')),p=priceUnits(price);
 const sats=Number((units*100000000n+p/2n)/p);btcToSats(satsToBtc(sats));return sats;
}
export function satsToUsdEntry(sats,price){
 btcToSats(satsToBtc(sats));const units=BigInt(sats)*priceUnits(price)/100000000n;
 const fraction=String(units%100000000n).padStart(8,'0').replace(/0+$/,'');
 return (units/100000000n)+'.'+(fraction||'00');
}
export function growthNumber(value){
 if(value==='')return 0;
 if(typeof value!=='string'||value.length>64||!/^\d+(?:\.\d+)?$/.test(value)||!Number.isFinite(Number(value)))
  throw Error('Enter a finite, non-negative annual growth guess.');
 return Number(value);
}
export function suggestedAllocation({totalSats,dates,growth='',asOf,price}){
 btcToSats(satsToBtc(totalSats));
 if(!Array.isArray(dates)||!dates.length||dates.length>24)throw Error('Choose 1–24 releases.');
 const now=Date.parse(asOf);
 if(typeof asOf!=='string'||!Number.isFinite(now))throw Error('A valid projection reference time is required.');
 const g=growthNumber(growth)/100,basePrice=Number(priceUnits(price))/1e8;
 // Reference: SchedulePlanner.js blob 8678771c7292e47532fc252640c75dca26c20577,
 // createEqualUsdSchedule. Retain its growth model, year length, rounding and
 // last-release correction; use Professional's validated dates, never Retail's
 // different calendar generator. Frozen asOf keeps review/approval deterministic.
 const prices=dates.map(date=>{
  const years=Math.max(0,(Date.parse(date+'T00:00:00Z')-now)/(365.25*24*60*60*1000));
  const price=basePrice*Math.pow(1+g,years);
  if(!Number.isFinite(price)||price<=0)throw Error('Growth projection is outside safe numeric limits.');
  return price;
 });
 const totalBtc=Number(satsToBtc(totalSats));
 const denom=prices.reduce((sum,p)=>sum+1/p,0),targetUsd=totalBtc/denom;
 if(!Number.isFinite(targetUsd)||targetUsd<=0)throw Error('Unsafe projected allocation.');
 let usedSats=0,referenceUsedBtc=0;
 const releases=dates.map((date,index)=>{
  const btc=index<dates.length-1?Number((targetUsd/prices[index]).toFixed(8)):
   Number((totalBtc-referenceUsedBtc).toFixed(8));
  const referenceSats=Math.round(btc*100000000);
  const amountSats=index<dates.length-1?referenceSats:totalSats-usedSats;
  // Do not silently replace the reference rounding at unsafe magnitudes.
  if(!Number.isSafeInteger(referenceSats)||referenceSats!==amountSats)
   throw Error('Suggested rounding is unsafe for this amount. Choose equal or manual amounts.');
  referenceUsedBtc+=btc;usedSats+=amountSats;
  return {date,amountSats};
 });
 const plan=validatePublicPlan(releases,totalSats);
 return {plan,prices,targetUsd:Number(targetUsd.toFixed(2)),growthPct:g*100,asOf};
}
export function buildPlannerPreview(values){
 const check=result=>{if(values.newGift)validateNewGiftPlan(result.plan,{now:values.now??new Date()});return result;};
 if(values.giftType==='multiple'&&values.allocation==='suggest'){
  return check(suggestedAllocation({totalSats:btcToSats(values.btc),
   dates:publicScheduleDates(values.start,values.count,values.period),
   price:values.price,growth:values.growth??'',asOf:values.projectionAsOf}));
 }
 return check({plan:createPublicPlan(values)});
}
