import {renderNetworkPresentation} from '../creator-browser-common.mjs';
import {fetchBitcoinPrice,priceState,requireFreshPrice,PRICE_FRESH_MS} from '../bitcoin-price.mjs';
import {previewFees,btcToSats,satsToBtc,invalidatePlannerState,publicScheduleDates,
 PLAN_KEY,DRAFT_KEY,SAVED_PLAN_KEY,localGiftDate} from '../public-date-planner.mjs';
import {buildPlannerPreview,usdToSats,satsToUsdEntry,growthNumber} from '../planner-amounts.mjs';
import {createDisclaimerGate} from '../disclaimer-gate.mjs';
import {DISCLAIMER_POLICY} from '../disclaimer-policy.mjs';
import {renderPlannerBrand} from '../professional-branding.mjs';
renderNetworkPresentation();
const $=id=>document.getElementById(id);
const legalGate=createDisclaimerGate(DISCLAIMER_POLICY);let legalVersion=null,legalUrl=null;
function requireLegalGate(){if(!legalGate.canContinue())throw Error('Review and explicitly accept the approved Professional disclaimer before continuing.');}
const form=$('planner');let reviewed=null,available=true,inputSnapshot=null,panel='welcome',initialized=false,finalReview=false;
let resumeFile=null;let pendingReturn=null;try{pendingReturn=creatorSession.planReviewNavigation?.consume()||null;}catch{/* Missing return authority starts the ordinary disclaimer flow. */}
let amountUnit='BTC',projectionAsOf=new Date().toISOString(),priceQuote=null,reviewedPrice=null,priceLoading=false,conversionSnapshot=null,reviewedOnce=false;
// The shell can read only the actual private gate/review, not a caller-supplied receipt.
creatorSession.planReviewNavigation?.bindReviewSource(()=>{
 if(!legalGate.canContinue()||!reviewed||!finalReview)return null;
 assertReviewed();
 return {planJSON:JSON.stringify(reviewed),draftJSON:creatorMemory.getItem(DRAFT_KEY),quote:reviewedPrice,
  disclaimer:{...legalGate.state(),acceptanceText:DISCLAIMER_POLICY.acceptanceText}};
});
const conversionPrice=()=>reviewed&&reviewedPrice?reviewedPrice.usd:conversionSnapshot?.quote.usd??requireFreshPrice(priceQuote);
const money=sats=>{try{const retained=reviewedPrice||conversionSnapshot?.quote,q=retained||priceQuote;const snapshot=!!retained&&q.observedAt<=Date.now()&&priceState(q,q.observedAt)==='fresh';if(priceState(q)==='unavailable'&&!snapshot)return 'USD unavailable';return '$'+Number(satsToUsdEntry(sats,q.usd)).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+(priceState(q)==='stale'&&!snapshot?' (stale)':'');}catch{return 'USD unavailable';}};
function priceLabel(){
 const q=reviewedPrice||conversionSnapshot?.quote||priceQuote,state=priceState(q);
 const snapshot=(reviewed&&reviewedPrice||conversionSnapshot)?(reviewed?'Reviewed conversion snapshot: ':'Fixed Bitcoin conversion snapshot: ')+q.usd+' USD/BTC, retrieved '+new Date(q.observedAt).toISOString()+'. Fixed satoshi amounts; this is not a current quote (current retrieval status: '+state+').':null;
 const text=snapshot||(state==='unavailable'?'BTC/USD price unavailable. BTC planning remains available.':
  (state==='fresh'?'Fresh retrieved BTC/USD · ':'Stale BTC/USD — not for a new conversion · ')+q.usd+' USD/BTC · retrieved '+new Date(q.observedAt).toISOString()+'. Coinbase retrieval time; not a guaranteed execution price.');
 for(const id of ['review-price-status','ready-price-status'])$(id).textContent=text;
 $('price-status').textContent=snapshot?'Conversion snapshot: '+q.usd+' USD/BTC · current price '+priceState(priceQuote)+'.':state==='fresh'?'Fresh retrieved BTC/USD · '+q.usd+' USD/BTC':state==='stale'?'Stale BTC/USD — unavailable for a new conversion.':'BTC/USD price unavailable. BTC planning remains available.';
}
async function refreshPrice(){
 priceLabel();if(priceLoading||reviewed||pendingReturn)return;priceLoading=true;
 try{priceQuote=await fetchBitcoinPrice();}catch{/* Keep only explicitly labelled stale data within its display window. */}
 finally{priceLoading=false;if(!reviewed){if(amountUnit==='USD'&&!conversionSnapshot&&captureUsdConversion())changed();update();}priceLabel();}
}
function values(){
 let btc=$('btc').value;
 if(amountUnit==='USD'){try{btc=conversionSnapshot&&conversionSnapshot.usd===$('usd').value?satsToBtc(conversionSnapshot.sats):satsToBtc(usdToSats($('usd').value,conversionPrice()));}catch{btc='';}}
 return {btc,giftType:form.elements.giftType.value,
 count:$('count').value===''?'':Number($('count').value),period:$('period').value,start:$('start').value,
 allocation:form.elements.allocation.value,manual:$('manual').value,
 conversionSnapshot,newGift:true,price:(()=>{try{return conversionPrice();}catch{return undefined;}})(),decisionVersion:2,amountUnit,strategy:form.elements.strategy.value,usd:$('usd').value,growth:$('growth').value,projectionAsOf};
}
function chooseAllocation(value){form.elements.allocation.value=value;}
const titles={welcome:'Liability Disclaimer',amount:'Plan Your Gift',type:'How would you like to give?',
 schedule:'Choose the release dates',allocation:'Plan Your Gift',strategy:'How should we set the amounts?',
 manual:'Your gift plan',growth:'Optional: growth guess'};
function steps(){
 const v=values(),route=['welcome','amount','type','schedule'];
 if(v.giftType==='one')return route;
 route.push('allocation');
 if(v.allocation&&v.allocation!=='equal'){
  route.push('strategy');
  if(v.strategy==='manual')route.push('manual');
  if(v.strategy==='suggest')route.push('growth');
 }
 return route;
}
function scheduleValid(){
 try{
  const v=values();
  $('start').min=localGiftDate();
  if(v.start<localGiftDate())return false;
  if(!['one','multiple'].includes(v.giftType)||!$('start').validity.valid||!$('start').value)return false;
  if(v.giftType==='multiple'&&(!$('count').value||!$('count').validity.valid))return false;
  publicScheduleDates(v.start,v.giftType==='one'?1:v.count,v.period);return true;
 }catch{return false;}
}
function renderPanels(){
 if(resumeFile)resumeFile.disabled=!initialized||!legalGate.canContinue();
 const route=steps();if(!route.includes(panel))panel='amount';
 for(const element of document.querySelectorAll('[data-panel]'))element.hidden=element.dataset.panel!==panel;
 const oneTimeReview=panel==='schedule'&&values().giftType==='one';
 $('plan-next').hidden=oneTimeReview;$('review').hidden=!oneTimeReview;
 const v=values();let manualValid=true;if(panel==='manual'){try{buildPlannerPreview(v);}catch{manualValid=false;}}
 $('plan-next').disabled=!manualValid||!initialized||!legalGate.canContinue()||(panel==='type'&&!v.giftType)||(panel==='schedule'&&!scheduleValid())||(panel==='allocation'&&!v.allocation)||(panel==='strategy'&&!form.elements.strategy.value);$('review').disabled=!initialized||!legalGate.canContinue()||(panel==='schedule'&&!scheduleValid());
 for(const button of document.querySelectorAll('[data-gift],#choose-equal,#choose-variable'))button.disabled=!initialized;
 $('stage-heading').textContent=panel==='schedule'&&v.giftType==='one'?'Choose the release date':titles[panel];
 $('plan-back').textContent='Back';$('plan-back').setAttribute('aria-label',panel==='welcome'?'Back to Professional identity':'Back');
}
function showPanel(next){panel=next;renderPanels();$('stage-heading').focus();}
function nextPanel(){
 try{
  const v=values();
  requireLegalGate();
  if(panel==='allocation'&&!v.allocation)throw Error('Choose equal or different amounts.');
  if(panel==='amount'){
   if(amountUnit==='USD'&&!conversionSnapshot){const usd=$('usd').value,quote=priceQuote,sats=usdToSats(usd,requireFreshPrice(quote));conversionSnapshot={usd,sats,quote};$('btc').value=satsToBtc(sats);inputSnapshot=JSON.stringify(values());creatorMemory.setItem(DRAFT_KEY,inputSnapshot);}
   btcToSats(v.btc);
  }
  if(panel==='type'&&!v.giftType)throw Error('Choose one release or multiple dates.');
  if(panel==='schedule'){if(!scheduleValid())throw Error('Choose valid release information. New gift dates must be today or later.');publicScheduleDates(v.start,v.giftType==='one'?1:v.count,v.period);}
  if(panel==='strategy'&&!['manual','suggest'].includes(form.elements.strategy.value))throw Error('Choose how to set the amounts.');
  if(panel==='strategy'&&v.allocation==='manual'&&!$('manual').value.trim()){
   const initial=buildPlannerPreview({...v,allocation:'equal'}).plan;
   $('manual').value=initial.releases.map(r=>r.date+', '+satsToBtc(r.amountSats)).join('\n');
   changed();update();
  }
  const route=steps(),index=route.indexOf(panel);
  if(index===route.length-1){reviewPlan();return;}
  $('status').textContent='';showPanel(route[index+1]);
 }catch(error){$('status').textContent=error.message;$('status').scrollIntoView({block:'center'});}
}
$('plan-next').addEventListener('click',nextPanel);
$('plan-back').addEventListener('click',()=>{
 revoke();const route=steps(),index=route.indexOf(panel);
 if(index===0){window.location.assign('../index.html');return;}
 $('status').textContent='';showPanel(route[index-1]);
});
function revoke(){
 creatorSession.planReviewNavigation?.clear();
 reviewed=null;reviewedPrice=null;finalReview=false;$('plan-ready').hidden=true;$('schedule-review').hidden=true;$('approve').disabled=true;form.hidden=false;
 $('review-status').textContent='';renderPanels();
 try{invalidatePlannerState(creatorMemory,creatorMemory);}
 catch{available=false;$('storage-warning').hidden=false;
  $('storage-warning').textContent='The in-memory creator session is unavailable. Restart the creator wizard.';}
}
function update(){
 const v=values(),one=v.giftType==='one';
 $('start').min=localGiftDate();
 $('count-label').hidden=one;$('period-label').hidden=one;$('release-schedule-heading').textContent=one?'Choose the release date':'Choose the release dates';for(const choice of document.querySelectorAll('[name="period-choice"]'))choice.checked=choice.value===$('period').value;
 $('date-label').textContent=one?'First day they can claim':'First date';
 $('btc-label').hidden=amountUnit!=='BTC';$('usd-label').hidden=amountUnit!=='USD';
 for(const unit of ['BTC','USD']){
  const b=$('unit-'+unit.toLowerCase());b.className=unit===amountUnit?'btn-primary':'btn-outline';
  b.setAttribute('aria-pressed',String(unit===amountUnit));
 }
 for(const b of document.querySelectorAll('[data-gift]')){
  const active=b.dataset.gift===v.giftType;b.className=active?'btn-primary':'btn-outline';b.setAttribute('aria-pressed',String(active));
 }
 for(const [id,active] of [['choose-equal',v.allocation==='equal'],['choose-variable',v.allocation==='manual'||v.allocation==='suggest']]){
  $(id).className=active?'btn-primary':'btn-outline';$(id).setAttribute('aria-pressed',String(active));
 }
 renderPanels();
 const entry=amountUnit==='BTC'?$('btc').value:$('usd').value,zero=entry.trim()===''||/^0(?:\.0*)?$/.test(entry.trim());
 $('conversion-note').textContent='';
 if(zero){$('usd-preview').textContent=amountUnit==='BTC'?'$0.00':'0.0000 BTC';if(priceState(priceQuote)!=='fresh')$('conversion-note').textContent='Zero-value display only; no fresh conversion price.';}
 else{try{$('usd-preview').textContent=amountUnit==='BTC'?money(btcToSats(v.btc)):satsToBtc(btcToSats(v.btc))+' BTC';}catch{$('usd-preview').textContent=amountUnit==='BTC'?'USD unavailable':'BTC conversion unavailable';}}

 try{
  const total=btcToSats(v.btc);$('manual-target').textContent=satsToBtc(total)+' BTC';$('manual-target-usd').textContent='≈ '+money(total);
  let sum=0;
  for(const line of v.manual.trim().split(/\r?\n/)){
   const fields=line.split(',').map(x=>x.trim());if(fields.length!==2)throw Error('Enter one date and BTC amount per line.');
   sum+=btcToSats(fields[1]);if(!Number.isSafeInteger(sum))throw Error('Manual total is outside safe limits.');
  }
  $('manual-current').textContent=satsToBtc(sum)+' BTC';$('manual-current-usd').textContent='≈ '+money(sum);
  $('manual-difference').dataset.balanced=String(sum===total);
  $('manual-difference').textContent=sum===total?'✓ Totals match perfectly!':
   'Difference: '+(sum<total?'-':'+')+satsToBtc(Math.abs(sum-total))+' BTC ('+(sum-total).toLocaleString()+' sats).';
 }catch(error){$('manual-difference').dataset.balanced='false';$('manual-current').textContent='—';$('manual-current-usd').textContent='';$('manual-difference').textContent=error.message;}
 try{
  const base=Number(conversionPrice()),g=growthNumber(v.growth)/100,p1=base*(1+g),p5=base*Math.pow(1+g,5);
  if(!Number.isFinite(p1)||!Number.isFinite(p5))throw Error('Projection outside safe limits.');
  $('growth-preview').textContent='Retrieved price: $'+base.toFixed(2)+'/BTC • In 1 year: $'+p1.toFixed(2)+' • In 5 years: $'+p5.toFixed(2)+' / BTC (hypothetical).';
 }catch{$('growth-preview').textContent='A fresh price and finite, non-negative growth guess are required for projections.';}
}
function changed(){
 // A control can emit input and then change for the same committed value.
 // A delayed duplicate must not erase a schedule just reviewed by the owner.
 const snapshot=JSON.stringify(values());
 if(snapshot===inputSnapshot)return;
 inputSnapshot=snapshot;
 const hadReview=reviewedOnce||!!reviewed||!!creatorMemory.getItem(PLAN_KEY)||!!creatorMemory.getItem(SAVED_PLAN_KEY);
 revoke();update();priceLabel();$('status').textContent=hadReview?'Plan changed. Review and approve the schedule again.':'';
 try{creatorMemory.setItem(DRAFT_KEY,JSON.stringify(values()));}catch{available=false;}
}
function captureUsdConversion(){
 try{
  const usd=$('usd').value,quote=priceQuote,sats=usdToSats(usd,requireFreshPrice(quote));
  conversionSnapshot={usd,sats,quote};$('btc').value=satsToBtc(sats);return true;
 }catch{$('btc').value='';return false;}
}
function inputChanged(event){
 if(event.target.name==='period-choice')$('period').value=event.target.value;
 if(event.target.name==='strategy')chooseAllocation(event.target.value);
 if(event.target.id==='btc'&&amountUnit==='BTC'&&conversionSnapshot&&$('btc').value!==satsToBtc(conversionSnapshot.sats))conversionSnapshot=null;
 if(event.target.id==='usd'&&amountUnit==='USD'&&conversionSnapshot?.usd!==$('usd').value){
  conversionSnapshot=null;
  captureUsdConversion();
 }
 changed();
}
form.addEventListener('input',inputChanged);
form.addEventListener('change',inputChanged);
for(const unit of ['BTC','USD'])$('unit-'+unit.toLowerCase()).addEventListener('click',()=>{
 if(amountUnit===unit)return;
 if(unit==='USD'&&!conversionSnapshot){try{requireFreshPrice(priceQuote);}catch(e){$('status').textContent=e.message;return;}}
 const v=values();
 if(unit==='USD'){
  if(conversionSnapshot&&v.btc===satsToBtc(conversionSnapshot.sats))$('usd').value=conversionSnapshot.usd;
  else try{
   const quote=priceQuote,usd=satsToUsdEntry(btcToSats(v.btc),requireFreshPrice(quote));
   // Switching display units must not round or reprice an existing Bitcoin target.
   $('usd').value=usd;conversionSnapshot={usd,sats:btcToSats(v.btc),quote};
  }catch{$('usd').value='';}
 }else $('btc').value=v.btc;
 amountUnit=unit;changed();update();
});
for(const b of document.querySelectorAll('[data-gift]'))b.addEventListener('click',()=>{
 form.elements.giftType.value=b.dataset.gift;changed();revoke();update();$('status').textContent='';
});
$('choose-equal').addEventListener('click',()=>{chooseAllocation('equal');changed();revoke();update();$('status').textContent='';});
$('choose-variable').addEventListener('click',()=>{
 chooseAllocation(form.elements.strategy.value||'manual');changed();revoke();update();$('status').textContent='';
});
for(const b of document.querySelectorAll('[data-growth]'))b.addEventListener('click',()=>{
 $('growth').value=b.dataset.growth;changed();update();
});
function reviewPlan(){
 revoke();
 try{
  requireLegalGate();
  const current=values();inputSnapshot=JSON.stringify(current);
  creatorMemory.setItem(DRAFT_KEY,inputSnapshot);
  if(current.allocation==='suggest')requireFreshPrice(conversionSnapshot?.quote||priceQuote);
  reviewedPrice=conversionSnapshot?.quote||(priceState(priceQuote)==='fresh'?priceQuote:null);
  renderReview(buildPlannerPreview(current));
 }catch(error){
  $('status').textContent=error.message;
  $('status').scrollIntoView({block:'center'});
 }
}
function renderReview(preview){
  const plan=preview.plan,fees=globalThis.bc1q21CreatorEngine.betaFundingQuote(plan);const body=$('schedule-rows');body.replaceChildren();
  plan.releases.forEach((release,i)=>{
   const row=document.createElement('tr');
   const cells=[i+1,release.date,...(preview.prices?['$'+preview.prices[i].toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})]:[]),satsToBtc(release.amountSats),preview.prices?'$'+preview.targetUsd.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):money(release.amountSats)];
   for(const text of cells){
    const cell=document.createElement('td');cell.textContent=text;row.append(cell);
   }body.append(row);
  });
  $('schedule-btc-total').textContent=satsToBtc(plan.totalSats);$('schedule-usd').textContent=money(plan.totalSats);
  $('gift-total').textContent=satsToBtc(plan.totalSats)+' BTC · '+money(plan.totalSats);
  $('release-count').textContent=String(plan.releases.length);
  $('service-fee').textContent=fees.serviceFeeSats.toLocaleString()+' sats · '+money(fees.serviceFeeSats);
  $('discovery-fee').textContent=fees.discoveryValueSats+' sats · beneficiary-owned';
  $('mining-fee').textContent=fees.estimatedMiningFeeSats.toLocaleString()+' sats · '+money(fees.estimatedMiningFeeSats);
  $('deposit-total').textContent=satsToBtc(fees.estimatedTotalSats)+' BTC · '+money(fees.estimatedTotalSats);
  $('projection-summary').hidden=!preview.prices;
  $('projection-price-heading').hidden=!preview.prices;$('schedule-total-label').colSpan=preview.prices?3:2;
  $('schedule-review').dataset.suggested=String(!!preview.prices);
  $('projection-target').hidden=!preview.prices;
  $('projection-target-usd').textContent=preview.prices?'$'+preview.targetUsd.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2}):'';
  $('schedule-usd-heading').textContent=preview.prices?'Projected USD*':'USD*';
  $('projection-summary').textContent=preview.prices?
   'Hypothetical growth guess: '+preview.growthPct+'%. Reference time: '+projectionAsOf+'. These are estimates, not guaranteed returns.':'';
  $('schedule-usd').textContent=preview.prices?'$'+(preview.targetUsd*plan.releases.length).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+' projected':money(plan.totalSats);
  reviewed=plan;reviewedOnce=true;priceLabel();finalReview=false;$('approve').disabled=true;$('schedule-review').hidden=false;$('plan-ready').hidden=true;form.hidden=true;
  $('stage-heading').textContent='Your gift plan';
  $('status').textContent='Review your public dates and exact satoshi amounts. No payment or signing is authorized.';
  $('review-status').textContent='';
  $('schedule-review').scrollIntoView({block:'start'});$('review-title').focus();
}
// Review is a local UI action, not an HTML form navigation. Do not rely on a
// native submit action under the deliberately restrictive form-action CSP.
$('review').addEventListener('click',reviewPlan);
form.addEventListener('submit',event=>{event.preventDefault();nextPanel();});
form.addEventListener('keydown',event=>{
 if(event.key==='Enter'&&!event.isComposing&&event.target.matches('input:not([type="radio"])')){
  event.preventDefault();nextPanel();
 }
});
$('edit').addEventListener('click',()=>{const previous=steps().at(-1);revoke();showPanel(previous);$('status').textContent='Review and approve again after editing.';if(priceState(priceQuote)!=='fresh')void refreshPrice();});
function assertReviewed(){
 requireLegalGate();
 if(!available||!reviewed)throw Error('Review the plan before approval.');
 const current=buildPlannerPreview(values()).plan;
 if(JSON.stringify(current)!==JSON.stringify(reviewed))throw Error('Plan changed. Review again.');
}
$('schedule-next').addEventListener('click',()=>{
 try{assertReviewed();finalReview=true;$('schedule-review').hidden=true;$('plan-ready').hidden=false;$('approve').disabled=false;$('stage-heading').textContent='Plan ready';$('ready-title').focus();}
 catch(error){revoke();$('status').textContent='Cannot continue: '+error.message;}
});
$('ready-back').addEventListener('click',()=>{
 try{assertReviewed();finalReview=false;$('approve').disabled=true;$('plan-ready').hidden=true;$('schedule-review').hidden=false;$('stage-heading').textContent='Your gift plan';$('review-title').focus();}
 catch(error){revoke();$('status').textContent='Cannot return to review: '+error.message;}
});
$('approve').addEventListener('click',()=>{
 try{
  assertReviewed();
  if(!finalReview)throw Error('Complete the final review before approval.');
  // Clear prior transaction state even when the new public schedule is identical.
  const plan=reviewed;invalidatePlannerState(creatorMemory,creatorMemory);
  creatorMemory.setItem(PLAN_KEY,JSON.stringify(plan));
  creatorSession.giftValuation=reviewedPrice?{planDigest:globalThis.bc1q21CreatorEngine.digest(plan),quote:structuredClone(reviewedPrice)}:null;
  creatorMemory.setItem(SAVED_PLAN_KEY,JSON.stringify(plan));
  creatorMemory.setItem('bc1q21-professional-return-allowed','yes');
  creatorSession.planReviewNavigation?.remember();
  window.location.assign('../funding-workspace.html');
 }catch(error){revoke();$('status').textContent='Cannot approve: '+error.message;}
});
function restore(){
 try{
  const v=JSON.parse(creatorMemory.getItem(DRAFT_KEY)||'null');
  if(v&&typeof v==='object'){
   panel='amount';
   for(const key of ['btc','usd','count','period','start','manual','growth'])if(typeof v[key]==='string'||typeof v[key]==='number')$(key).value=String(v[key]);
   amountUnit=v.amountUnit==='USD'?'USD':'BTC';
   const c=v.conversionSnapshot;if(c&&(amountUnit==='USD'||satsToBtc(c.sats)===$('btc').value)&&c.usd===$('usd').value&&priceState(c.quote,c.quote?.observedAt)==='fresh'&&usdToSats(c.usd,c.quote.usd)===c.sats)conversionSnapshot=c;
   if(typeof v.projectionAsOf==='string'&&Number.isFinite(Date.parse(v.projectionAsOf)))projectionAsOf=v.projectionAsOf;
   form.elements.strategy.value=v.decisionVersion===2&&['manual','suggest'].includes(v.strategy)?v.strategy:'';
   for(const name of v.decisionVersion===2?['giftType','allocation']:[]){
    const input=[...form.elements[name]].find(el=>el.value===v[name]&&!el.disabled);if(input)input.checked=true;
   }
  }
  const profile=JSON.parse(creatorMemory.getItem('bc1q21-professional-profile-draft')||'null');
  renderPlannerBrand(document,profile);
 }catch{/* Corrupt drafts never create an approved plan. */}
 if(!legalGate.canContinue())panel='welcome';
 revoke();update();inputSnapshot=JSON.stringify(values());
}
function resumePlanReady(document){
 const record=pendingReturn;pendingReturn=null;
 if(!record)return;
 try{
  if(record.disclaimer.version!==document.version||record.disclaimer.acceptanceText!==document.acceptanceText||record.disclaimer.accepted!==true||
     creatorMemory.getItem(DRAFT_KEY)!==record.draftJSON)throw Error('The retained review or disclaimer changed.');
  const plan=JSON.parse(record.planJSON);
  if(record.quote!==null&&priceState(record.quote,record.quote?.observedAt)!=='fresh')throw Error('Invalid retained conversion snapshot.');
  reviewed=plan;reviewedPrice=record.quote;
  const preview=buildPlannerPreview(values());
  if(JSON.stringify(preview.plan)!==record.planJSON)throw Error('The retained plan changed.');
  inputSnapshot=JSON.stringify(values());
  // Restore only the prior explicit acceptance after re-verifying the same PDF.
  // revoke() already discarded all wallet, funding, signing and broadcast state.
  legalGate.setAcceptance({version:document.version,checked:true});requireLegalGate();
  $('disclaimer-acceptance').checked=true;renderReview(preview);
  finalReview=true;$('schedule-review').hidden=true;$('plan-ready').hidden=false;$('approve').disabled=false;
  $('stage-heading').textContent='Plan ready';$('ready-title').focus();
 }catch(error){legalGate.setAcceptance({version:document.version,checked:false});$('disclaimer-acceptance').checked=false;revoke();showPanel('welcome');$('legal-status').textContent='Review the disclaimer and plan again: '+error.message;}
}
// BFCache/back navigation must not revive review or transaction approval.
window.addEventListener('pageshow',event=>{if(event.persisted)restore();});
restore();
initialized=true;renderPanels();
$('planner-startup').hidden=true;

$('disclaimer-acceptance').addEventListener('change',()=>{
 legalGate.setAcceptance({version:legalVersion,checked:$('disclaimer-acceptance').checked});
 revoke();update();
});
$('disclaimer-open').addEventListener('click',()=>{if(legalUrl)window.open(legalUrl,'_blank','noopener,noreferrer');});
void legalGate.prepare().then(document=>{
 if(!document){renderPanels();return;}
 legalVersion=document.version;
 legalUrl=document.url;
 $('disclaimer-download').href=legalUrl;$('disclaimer-download').hidden=false;
 const frame=window.document.createElement('iframe');frame.title='Approved Professional Liability Disclaimer';frame.src=legalUrl;
 $('disclaimer-frame').replaceChildren(frame);
 $('disclaimer-label').textContent=document.acceptanceText;
 $('disclaimer-open').disabled=false;$('disclaimer-open').textContent='Open full PDF';
 $('disclaimer-acceptance').checked=false;$('disclaimer-acceptance').disabled=false;
 $('legal-navigation-note').textContent='Explicit acceptance of this approved document is required before proceeding.';
 renderPanels();resumePlanReady(document);
}).catch(error=>{
 $('legal-status').textContent=error.message;$('disclaimer-acceptance').disabled=true;renderPanels();
});

// Automatic refresh needs no customer confirmation. Reviewed satoshi amounts are frozen.
void refreshPrice();
let priceTimer=setInterval(()=>{priceLabel();if(!reviewed)void refreshPrice();},PRICE_FRESH_MS);
window.addEventListener('pagehide',()=>{clearInterval(priceTimer);priceTimer=null;});
window.addEventListener('pageshow',()=>{if(!priceTimer){void refreshPrice();priceTimer=setInterval(()=>{priceLabel();if(!reviewed)void refreshPrice();},PRICE_FRESH_MS);}});

queueMicrotask(()=>document.documentElement.removeAttribute('data-customer-loading'));

$('btc').addEventListener('blur',()=>{try{const canonical=satsToBtc(btcToSats($('btc').value));if(canonical!==$('btc').value){$('btc').value=canonical;changed();update();}}catch{/* Keep invalid input visible for validation; never round. */}});

const resumeOptions=document.createElement('details'),resumeTitle=document.createElement('summary');resumeTitle.textContent='Resume an existing gift';resumeOptions.id='creator-resume-options';resumeOptions.open=location.hash==='#resume';resumeOptions.append(resumeTitle);const resumeText=document.createElement('p');resumeText.textContent='Accept the disclaimer, then select the original signed transaction and public recovery JSON files together. This verifies the saved transaction locally, including an older schedule. It does not create another gift, sign or send Bitcoin. Keep these files private; never select recovery words.';resumeOptions.append(resumeText);resumeFile=document.createElement('input');resumeFile.id='creator-resume-files';resumeFile.type='file';resumeFile.multiple=true;resumeFile.accept='.json';resumeFile.disabled=!legalGate.canContinue();resumeOptions.append(resumeFile);document.querySelector('[data-panel=welcome]').append(resumeOptions);
const existingFunds=document.createElement('p');existingFunds.textContent='Already funded the dedicated gift wallet? Keep the same wallet and original release schedule. Continue below to review that plan, connect its public account and check its receiving address. Existing funding and gift history are checked before requesting a deposit. Do not send another payment merely to resume.';resumeOptions.append(existingFunds);
const resumeView=document.createElement('section');resumeView.id='creator-resume-review';resumeView.hidden=true;resumeView.className='customer-task';document.querySelector('main').append(resumeView);let resumeTurn=0;
resumeFile.onchange=async()=>{const turn=++resumeTurn;try{requireLegalGate();const files=[...resumeFile.files];if(files.length!==2||files.some(f=>f.size>2000000))throw Error('Select exactly the two original JSON exports, at most2 MB each');const records=await Promise.all(files.map(f=>f.text().then(JSON.parse)));requireLegalGate();if(turn!==resumeTurn)return;const signed=records.find(r=>r.format==='professional-customer-held-signed-transaction-v1'),recovery=records.find(r=>r.format==='professional-public-recovery-v2');if(!signed||!recovery)throw Error('The original signed transaction and dedicated-wallet public recovery record are required');const E=globalThis.bc1q21CreatorEngine,checked=E.inspectSavedCreatorFiles({signed,recovery}),binding=E.digest({signed,recovery});resumeView.replaceChildren();const heading=document.createElement('h2');heading.textContent='Review your existing signed gift';const info=document.createElement('p');info.textContent='Signed transaction '+checked.summary.txid+' · principal '+checked.summary.principalSats+' sats · exact mining fee '+checked.summary.miningFeeSats+' sats. Prior submission history is unknown. No transaction will be changed or sent by continuing.';resumeView.append(heading,info);const list=document.createElement('ul');for(const release of recovery.plan.releases){const item=document.createElement('li');item.textContent=release.date+' · '+satsToBtc(release.amountSats)+' BTC';list.append(item);}resumeView.append(list);const next=document.createElement('button');next.id='creator-resume-continue';next.textContent='Continue with this exact signed gift';next.onclick=()=>{try{requireLegalGate();if(binding!==E.digest({signed,recovery}))throw Error('Saved gift changed');E.inspectSavedCreatorFiles({signed,recovery});const retained=creatorSession.workflow;if(retained.prepared||retained.verified){if(retained.verified?.rawTransactionHex===signed.rawTransactionHex){location.assign('../finish-workspace.html');return;}throw Error('Another transaction is already retained. Resume or securely save that transaction; this import cannot replace it.');}creatorMemory.setItem(PLAN_KEY,JSON.stringify(recovery.plan));delete creatorSession.retainedGiftContext;delete creatorSession.giftValuation;creatorSession.savedCreatorFiles=structuredClone({signed,recovery});location.assign('../funding-workspace.html');}catch(e){info.textContent='Resume stopped: '+e.message;}};const cancel=document.createElement('button');cancel.id='creator-resume-cancel';cancel.textContent='Back';cancel.onclick=()=>{resumeTurn++;resumeView.hidden=true;form.hidden=false;renderPanels();};resumeView.append(next,cancel);form.hidden=true;$('schedule-review').hidden=true;$('plan-ready').hidden=true;resumeView.hidden=false;heading.tabIndex=-1;heading.focus();}catch(e){$('status').textContent='Saved gift verification stopped: '+e.message+'. Nothing signed or sent.';}};
