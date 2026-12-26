import {validateGiftValuation,historicalUSD,recordedGiftURL,valuationRows} from './bitcoin-price.mjs';
import {reconcileClaimObservation} from './beneficiary-browser-engine.mjs';
import {validateOutspend} from './bitcoin-service-evidence.mjs';
import {boundedMonitor} from './customer-background.mjs';
import {reviewedFeeContext} from './bitcoin-fees.mjs';
import {ACTIVE_NETWORK,ACTIVE_GENESIS} from './network-profiles.mjs';
import {transactionNetwork,submissionDescription} from './browser-transaction-network.mjs';
import {inspectIndependentFunding} from './creator-independent-service.mjs';
import {engine,plan,guard,brand,rows,customerNetwork,bitcoinAmount,download,taskViews,taskButton,optionalControls,creatorOutputReference,creatorSendConsentValid,creatorCompletionPresentation,giftCardPDF} from './creator-browser-common.mjs';
brand();const $=id=>document.getElementById(id),E=engine();
const flow=taskViews(document.querySelector('main>.bar')||document.querySelector('main>header'));
const sendView=flow.add('send','Send the verified gift transaction','Review this signed transaction before giving separate permission to send it. Signing alone does not authorize sending. A current exact authorization is required; this recovery path requires explicit send approval.',[$('verified-transaction')]);
const confirmation=flow.add('confirmation','Sending your Bitcoin gift','Checking the same transaction automatically. Do not send it again while its status is uncertain.');
const handoff=flow.add('handoff','Your Bitcoin gift has been sent','Awaiting Bitcoin network confirmation. You may prepare the gift card and private handoff.',[$('recipient-handoff-preview'),$('print-summary')]);
flow.root.prepend($('summary'));
const technical=optionalControls('Optional records and transaction details',[$('finish-notice'),$('finish-transaction-status'),$('handoff-stage'),$('next-action')]);
const previousHandoff=document.createElement('div');while($('recipient-handoff-preview').firstChild)previousHandoff.append($('recipient-handoff-preview').firstChild);technical.append(previousHandoff);flow.root.append(technical);
const handoffWords=document.createElement('p');handoffWords.className='creator-recovery-handoff';handoffWords.textContent='Important — Your 12 Recovery Words. '+'Privately give the beneficiary this dedicated gift wallet’s 12 recovery words. They are the only secret needed for supported independent recovery. Never enter them on the website. Anyone retaining the words can control the wallet, subject to its Bitcoin time locks.';$('recipient-handoff-preview').append(handoffWords);

for(const old of document.querySelectorAll('main>section'))old.hidden=true;
flow.show('send',{focus:false});
let departed=false,completionNav=null,completionDialog=null,retryAllowed=()=>false;
function completedGift(o){return !!o&&(['CONFIRMED','MEMPOOL OBSERVED'].includes(o.lastVerified?.state)||o.currentAvailable&&['CONFIRMED','MEMPOOL OBSERVED'].includes(o.state));}
function paintCompletedGift(o){
 if(!completedGift(o))return false;
 if(!customerNetwork.regtest&&customerNetwork.enabled)flow.root.querySelector('.customer-network-notice').textContent='Bitcoin Mainnet — real Bitcoin. Your gift record and network status are shown below.';
 const safe=creatorCompletionPresentation(o),material=!safe;
 const exactRecords=$('creator-exact-output-record');if(exactRecords&&exactRecords.parentElement!==technical)technical.append(exactRecords);$('creator-finish-review')?.setAttribute('hidden','');
 if(flow.current!=='handoff')flow.show('handoff');handoff.querySelector('h2').textContent=material?'Your gift needs attention':'Congratulations!';handoff.querySelector('h2+p').textContent=material?'Your gift record is retained, but current Bitcoin evidence requires attention. Do not assume the original funding remains valid.':'You have successfully created your Bitcoin gift.';
 const status=material?'Gift funding verification needs attention: '+(o.issue?.message||'Conflicting or changed blockchain evidence. Do not resend automatically.'):o.currentAvailable&&o.state==='CONFIRMED'?'Your Bitcoin gift has been confirmed by the Bitcoin network. No further action is required from you.':o.currentAvailable&&o.state==='MEMPOOL OBSERVED'?'Your gift has been sent and is pending final Bitcoin network confirmation. No further action is required from you.':'Your gift was previously observed on the Bitcoin network. Current verification is temporarily unavailable; final confirmation is not asserted. No automatic resend.';
 $('summary').textContent=status;handoff.querySelector('h2+p').after($('summary'));if(completionNav)completionNav.hidden=false;if($('gift-print-status'))$('gift-print-status').textContent=status;
 $('print-summary').disabled=material||!$('gift-beneficiary-qr')?.src.startsWith('data:image/png');
 return true;
}
function unavailable(message,submissionAction=false,error=null){
 if(departed)return;
 const state=creatorSession.workflow?.submission||{},observation=state.observation;
 if(observation){observation.currentAvailable=false;observation.inputsUnspent=false;
  // Failed provider reads are not evidence that an established gift is contradicted.
  // Explicit local binding/validated observation failures can add an issue;
  // structured spending conflicts and confirmation changes are also retained by show().
  if(['CREATOR_CONTEXT_CHANGED','OBSERVED_TRANSACTION_MISMATCH','OBSERVED_CONFIRMATION_CONFLICT'].includes(error?.code))observation.issue={material:true,message};
 }
 if(paintCompletedGift(observation)){$('finish-transaction-status').textContent=message+' · Provider '+(creatorSession.workflow?.funding?.url??'Unavailable')+(observation.lastVerified?.at?' · Last successful verification '+new Date(observation.lastVerified.at).toUTCString():'');return;}

 if(completionNav)completionNav.hidden=true;if($('print-summary'))$('print-summary').disabled=true;if(completionDialog?.open)completionDialog.close();
 const started=!!(state.attempted||state.observedExisting);if(state.observation){state.observation.currentAvailable=false;state.observation.inputsUnspent=false;}
 if($('gift-print-status'))$('gift-print-status').textContent='Current Bitcoin confirmation unavailable. Do not treat this summary as proof of funding.';
 flow.show(started?'confirmation':'send');
 const text=started?(state.observation?.lastVerified?'Last verified: '+state.observation.lastVerified.state+'; current observation unavailable':submissionDescription(state,'Observation unavailable'))+' · '+message:(submissionAction?'SIGNED — NOT BROADCAST. Pre-submission verification failed: ':'Signed transaction retained. Read-only observation unavailable: ')+message;
 for(const id of ['summary','finish-transaction-status','finish-broadcast-status'])$(id).textContent=text;
 $('finish-notice').textContent=started?'Submission outcome and current indexing observation are separate. No gift completion is established.':'No broadcast POST was started by this action. The exact signed transaction is retained.';
 $('handoff-stage').textContent='Private recipient delivery is not observed.';
 $('next-action').textContent=started?'Refresh the exact transaction status. Do not resend automatically.':'Resolve the verification error, then explicitly send this same verified transaction.';
 if(!started&&$('creator-broadcast'))$('creator-broadcast').disabled=!!creatorSession.workflow?.verified?.importedSigned;
 if($('creator-retry-same'))$('creator-retry-same').hidden=!retryAllowed();
}
try{
 const p=plan(),w=creatorSession.workflow,r=w.prepared,v=w.verified,check=guard();rows('releases',p.releases);$('gift-details').hidden=false;
 if(!r||!v||v.requestDigest!==r.requestDigest||E.canonical(r.plan)!==E.canonical(p))throw Error('No exact-plan signed verification exists in this open application');
 E.requireGiftAddressAcknowledgement(w.registration,p);if(E.canonical(w.registration.wallet)!==E.canonical(r.wallet))throw Error('Gift account changed');
 const checked=E.verifySignedBase64(r,v.signedPsbtBase64);if(checked.txid!==v.receipt.txid)throw Error('Verified transaction changed');
 $('summary').textContent='SIGNED — NOT BROADCAST. '+p.releases.length+' '+(p.releases.length===1?'release':'releases')+' · '+p.totalSats+' sats.';$('verified-transaction').hidden=false;
 $('verified-transaction-details').textContent='Locally verified transaction '+v.receipt.txid+'. Mining '+r.feeSats+' sats; service '+r.serviceFeeSats+' sats; discovery '+r.discovery.valueSats+' sats. No mempool acceptance or confirmation established.';
 $('finish-notice').textContent='SIGNED — NOT BROADCAST. No gift delivery completed.';$('finish-transaction-status').textContent='SIGNED — NOT BROADCAST';$('finish-broadcast-status').textContent='SIGNED — NOT BROADCAST';$('handoff-stage').textContent='Signature verified locally; recipient delivery pending.';$('next-action').textContent='Save transaction and optional recovery materials before closing. Use the separate send control only after reviewing the transaction.';
 for(const [id,text,value]of [['creator-export-transaction','Save verified signed transaction',{format:'professional-customer-held-signed-transaction-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,txid:v.receipt.txid,rawTransactionHex:v.rawTransactionHex,signedPsbtBase64:v.signedPsbtBase64}],['creator-export-recovery','Save optional public recovery record',E.recoveryManifest(r,v.rawTransactionHex)]]){
  const b=document.createElement('button');b.id=id;b.type='button';b.textContent=text;b.onclick=()=>download(id+'.json',value);$('verified-transaction').append(b);
 }

 let monitor=null;window.addEventListener('pagehide',()=>{departed=true;monitor?.stop('Page closed');});
 const provider=w.funding.url;let automatic=false,automaticGrant=null;
 const consentValid=()=>(!automatic||w.creatorSendConsent===automaticGrant)&&creatorSendConsentValid(w.creatorSendConsent,{request:r,registration:w.registration,provider,revision:creatorSession.revision,raw:v.rawTransactionHex},E);
 const current=()=>{try{if(departed)throw Error('Page context changed');check();if(w.funding?.url!==provider||w!==creatorSession.workflow||w.prepared!==r||w.verified!==v||E.canonical(r.plan)!==E.canonical(plan()))throw Error('Verified transaction context changed');E.requireGiftAddressAcknowledgement(w.registration,p);if(E.canonical(w.registration.wallet)!==E.canonical(r.wallet))throw Error('Gift account changed');const exact=E.verifyReturn(r,Uint8Array.from(atob(v.signedPsbtBase64),c=>c.charCodeAt(0)));if(exact.receipt.txid!==v.receipt.txid||exact.rawTransactionHex!==v.rawTransactionHex)throw Error('Signed transaction bytes changed');}catch(cause){throw Object.assign(new Error(cause.message,{cause}),{code:'CREATOR_CONTEXT_CHANGED'});}};
 const network=transactionNetwork({url:w.funding.url,engine:E,applicationOrigin:location.origin,fetcher:(url,options)=>{current();if(automatic&&options?.method==='POST'){if(!consentValid())throw Error('Exact signing and sending authorization expired or changed before submission');w.creatorSendConsent.used=true;}return fetch(url,options);}});
 w.submission??={network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,state:'NOT SUBMITTED'};
 if(['CONFIRMED','MEMPOOL OBSERVED'].includes(w.submission.state))w.submission.observedExisting=true;
 if(w.submission.txid&&w.submission.txid!==v.receipt.txid)throw Error('Submission record belongs to a different transaction; retained data must be reconciled, not reset');
 const binding=E.digest({raw:v.rawTransactionHex,url:w.funding.url,network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS});if(w.submission.binding&&w.submission.binding!==binding)throw Error('Submission/provider binding changed');w.submission.binding=binding;
 if(!w.submission.observation&&['MEMPOOL OBSERVED','CONFIRMED'].includes(w.submission.state))w.submission.observation={txid:v.receipt.txid,epoch:0,state:w.submission.state,lastVerified:{state:w.submission.state,at:null,blockHash:w.submission.blockHash??null},currentAvailable:false,inputsUnspent:false,missingCount:0};
 let observationEpoch=w.submission.observation?.epoch||0;
 retryAllowed=()=>{const o=w.submission.observation;return !!w.submission.attempted&&o?.inputsUnspent===true&&!o.currentAvailable&&!o.conflict&&(!(o.lastVerified||w.submission.phase==='SUBMISSION ACCEPTED')||o.missingCount>=3);};
 async function observeStatus(service){const turn=++observationEpoch,result=await service.observe(v.rawTransactionHex);current();const evidence={inputsUnspent:false,conflict:false};if(result.state==='NOT OBSERVED'){evidence.inputsUnspent=true;for(const txid of new Set(r.intent.inputs.map(i=>i.txid))){const spends=JSON.parse(await service.request('/tx/'+txid+'/outspends'));current();for(const input of r.intent.inputs.filter(i=>i.txid===txid)){const spent=validateOutspend(spends,input.vout);if(spent)evidence.inputsUnspent=false;if(spent&&spends[input.vout].txid&&spends[input.vout].txid!==v.receipt.txid)evidence.conflict=true;}}}return {result,turn,evidence};}
 const show=(result,turn=++observationEpoch,evidence={})=>{
  if(departed)return;const previous=w.submission.observation||{},observed=reconcileClaimObservation(previous,result,turn);if(observed===previous)return;
  w.submission.observation={...observed,...evidence,...(['CONFIRMED','MEMPOOL OBSERVED'].includes(result.state)?{issue:null}:{})};Object.assign(w.submission,result);backReview.hidden=false;
  const ready=['CONFIRMED','MEMPOOL OBSERVED'].includes(result.state)&&w.submission.observation.currentAvailable&&!w.submission.observation.conflict;
  if(completionNav)completionNav.hidden=!completedGift(w.submission.observation);if(!completedGift(w.submission.observation)&&completionDialog?.open)completionDialog.close();
  if(result.state==='MEMPOOL OBSERVED'&&previous.lastVerified?.state==='CONFIRMED')w.submission.observation.issue={material:true,message:'Previously confirmed transaction is now unconfirmed; possible chain reorganization.'};
  if(result.state==='CONFIRMED'&&previous.lastVerified?.blockHash&&previous.lastVerified.blockHash!==result.blockHash)w.submission.observation.issue={material:true,message:'Confirmation block changed; review possible chain reorganization.'};
  if(ready){w.submission.observedExisting=true;send.disabled=true;}
  const text=ready?(result.state==='CONFIRMED'?'Your Bitcoin gift has been confirmed by the Bitcoin network.':'Your Bitcoin gift has been sent. Bitcoin network confirmation is pending.'):
   evidence.conflict?'Conflicting input spend observed — do not resend.':result.state==='NOT OBSERVED'&&w.submission.observation.lastVerified?'This gift was previously observed; current verification is unavailable. Do not send it again.':submissionDescription(w.submission,result.state);
  $('summary').textContent=text;
  $('verified-transaction-details').textContent='Verified transaction '+v.receipt.txid+' · '+result.state+' · mining '+r.feeSats+' sats · service '+r.serviceFeeSats+' sats.';
  $('finish-transaction-status').textContent=result.state+(result.confirmations?' · '+result.confirmations+' '+(result.confirmations===1?'confirmation':'confirmations'):'');$('finish-transaction-status').textContent+=' · Provider '+provider+' · Verification observed '+new Date(w.submission.observation.observedAt).toUTCString();$('finish-broadcast-status').textContent=result.state;
  $('finish-notice').textContent=text+' Private beneficiary delivery is not independently observed.';
  $('handoff-stage').textContent=ready?'Private recipient delivery not yet established; it remains your responsibility.':'No current successful sending observation established.';
  $('next-action').textContent=ready?'Download and safely save the gift card, then deliver the recovery words privately. Technical downloads are optional. Automatic checks continue only while this page is open.':'Checking this same transaction automatically; no automatic rebroadcast.';
  if($('gift-print-status'))$('gift-print-status').textContent=text+' Observation checked '+new Date().toLocaleString('en-US',{timeZone:'UTC',year:'numeric',month:'short',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false})+' UTC.';
  if($('print-summary'))$('print-summary').disabled=!ready||!$('gift-beneficiary-qr')?.src.startsWith('data:image/png');
  if($('creator-retry-same'))$('creator-retry-same').hidden=!retryAllowed();
  if(paintCompletedGift(w.submission.observation))return;
  flow.show(!w.submission.attempted&&!w.submission.observedExisting?'send':'confirmation');
 };

 function startConfirmation(){
  if(departed||(monitor&&!monitor.stopped))return;
  monitor=boundedMonitor({current:()=>{try{current();return true;}catch{return false;}},interval:i=>i<8?15000:30000,
   run:async op=>{const service=transactionNetwork({url:w.funding.url,engine:E,applicationOrigin:location.origin,fetcher:op.fetch});const observed=await observeStatus(service);op.check();current();show(observed.result,observed.turn,observed.evidence);return observed.result.state==='CONFIRMED';},
   onError:e=>unavailable('Current observation unavailable; signed receipt retained. Do not resend. '+e.message,false,e),onStop:r=>{if(r.includes('budget')){unavailable(r);$('next-action').textContent=r+'. Refresh confirmation to resume; do not resend.';}}});
 }
 let refreshing=false;const refresh=document.createElement('button');refresh.id='creator-refresh-confirmation';refresh.textContent='Refresh Bitcoin confirmation';refresh.onclick=async()=>{if(refreshing||departed)return;refreshing=true;refresh.disabled=true;try{if(v.importedSigned&&!w.submission.attempted&&!w.submission.observedExisting){await reconcileImported();return;}if(monitor&&!monitor.stopped){await monitor.checkNow();return;}current();const observed=await observeStatus(network);current();show(observed.result,observed.turn,observed.evidence);if(observed.result.state!=='CONFIRMED')startConfirmation();}catch(e){unavailable('Current observation unavailable; do not infer confirmation. '+e.message,false,e);}finally{refreshing=false;refresh.disabled=false;}};
 const send=document.createElement('button');send.id='creator-broadcast';send.textContent='Send this verified transaction'+(customerNetwork.regtest?' — regtest only':'');
 const revalidate=async()=>{current();if(automatic&&!consentValid())throw Error('Exact signing and sending authorization expired or changed');const f=await inspectIndependentFunding({allowUnconfirmed:true,url:w.funding.url,wallet:w.registration.wallet,outpoints:r.intent.inputs,engine:E,applicationOrigin:location.origin,includeFees:false});const options={network:ACTIVE_NETWORK,genesis:E.GENESIS,plan:p,wallet:w.registration.wallet,utxos:f.utxos,...reviewedFeeContext(r),discovery:w.registration.discovery};let rebuilt=E.prepareBetaCreation(options);if(v.importedSigned&&rebuilt.unsigned.unsignedPsbtBase64!==r.unsigned.unsignedPsbtBase64)rebuilt=E.prepareBetaCreation({...options,legacyOutputMetadata:true});current();if(rebuilt.unsigned.unsignedPsbtBase64!==r.unsigned.unsignedPsbtBase64)throw Error('Funding or quote changed');if(automatic&&!consentValid())throw Error('Exact signing and sending authorization expired during verification');};
 send.onclick=async()=>{
  if(send.disabled)return;if(!window.confirm((v.importedSigned?'Prior submission history is unknown. Send ONLY this exact retained and reverified transaction to your selected ':'Submit this exact Jade-verified transaction to your selected ')+customerNetwork.label+' service? This spends the selected outputs.'))return;
  send.disabled=true;$('summary').textContent='Broadcast operation in progress — checking this exact signed transaction; acceptance not established.';
  try{current();const turn=++observationEpoch;const result=await network.submit({raw:v.rawTransactionHex,state:w.submission,revalidate,beforeSubmit:()=>{current();if(automatic&&!consentValid())throw Error('Exact signing and sending authorization expired or changed before submission');return true;}});current();show(result,turn);}catch(e){unavailable(e.message,true,e);}finally{if((w.submission.attempted||w.submission.observedExisting)&&w.submission.state!=='CONFIRMED')startConfirmation();}
 };
 let importChecking=false;
 async function reconcileImported(){if(importChecking)return;importChecking=true;send.disabled=true;refresh.disabled=true;try{const observed=await observeStatus(network);if(observed.result.state==='NOT OBSERVED'){await revalidate();current();if(!observed.evidence.inputsUnspent||observed.evidence.conflict)throw Error('Original inputs are spent or conflicting; do not resend');}current();show(observed.result,observed.turn,observed.evidence);if(observed.result.state!=='NOT OBSERVED')startConfirmation();if(observed.result.state==='NOT OBSERVED'){send.disabled=false;$('finish-notice').textContent='The selected service does not currently observe this transaction and reports its original inputs confirmed and unspent. Prior submission history is unknown. Sending requires your separate explicit approval; do not retry automatically.';}}catch(e){unavailable(e.message,false,e);}finally{importChecking=false;refresh.disabled=false;}}
 if(v.importedSigned){send.disabled=true;send.textContent='Review sending this retained signed transaction';$('summary').textContent='SIGNED — PRIOR SUBMISSION HISTORY UNKNOWN. Checking the exact transaction and its inputs; do not sign or fund again.';void reconcileImported();}
 const retry=document.createElement('button');retry.id='creator-retry-same';retry.textContent='Review retry of this same signed transaction';retry.hidden=true;
 retry.onclick=async()=>{if(retry.disabled)return;retry.disabled=true;monitor?.stop('Explicit same-transaction retry');try{
  current();const turn=++observationEpoch;const result=await network.retry({raw:v.rawTransactionHex,state:w.submission,revalidate,authorizeRetry:()=>{current();const approved=window.confirm('Retry ONLY this exact signed transaction '+v.receipt.txid+' through the same selected service? Its status is not currently observed. This does not change its outputs or fee.');current();return approved;}});current();show(result,turn);
 }catch(e){unavailable(e.message,true,e);}finally{retry.disabled=false;if((w.submission.attempted||w.submission.observedExisting)&&w.submission.state!=='CONFIRMED')startConfirmation();}};
 confirmation.append(retry);

 send.classList.add('task-primary');refresh.classList.add('task-primary');$('verified-transaction').append(send);confirmation.append(refresh);sendView.append(taskButton('creator-inspect-status','Check existing transaction status',()=>{flow.show('confirmation');refresh.click();},{secondary:true}));technical.append(taskButton('creator-check-again','Check transaction status',()=>refresh.click(),{secondary:true}));
 const signedReview=optionalControls('All verified destinations in transaction order',[creatorOutputReference(r,E)]);signedReview.id='creator-exact-output-record';sendView.append(signedReview);
 const backReview=taskButton('creator-finish-review','Back to signed transaction review',()=>{try{current();if(completedGift(w.submission.observation)){technical.append(signedReview);technical.open=true;signedReview.open=true;return;}backReview.hidden=true;monitor?.stop('Customer returned to signed review');if(completionNav)completionNav.hidden=true;flow.show('send');signedReview.open=true;$('summary').textContent='Exact signed transaction retained · '+v.receipt.txid+'. Review only; no new signature or broadcast.';}catch(e){unavailable(e.message,false,e);}},{secondary:true});backReview.classList.remove('customer-back');technical.append(backReview);backReview.hidden=true;
 let giftValuation=null;try{const record=creatorSession.giftValuation;if(record?.planDigest===E.digest(p)){giftValuation=validateGiftValuation({format:'professional-plan-valuation-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,txid:v.receipt.txid,source:record.quote.source,observedAt:record.quote.observedAt,usd:record.quote.usd,totalSats:p.totalSats,releases:p.releases},{txid:v.receipt.txid,network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,releases:p.releases});}}catch{/* Missing historical valuation is unavailable, never replaced with current price. */}
 const baseGiftURL=E.giftAccessURL(v.rawTransactionHex,E.recoveryManifest(r,v.rawTransactionHex).releases),recoveryURL=giftValuation?recordedGiftURL(baseGiftURL,giftValuation,E.digest):baseGiftURL,originalUSD=valuationRows(p.releases.map(r=>r.amountSats),giftValuation);
 const beneficiary=document.createElement('a');beneficiary.id='creator-beneficiary-link';beneficiary.href=recoveryURL;beneficiary.target='_blank';beneficiary.rel='noopener';beneficiary.textContent='Beneficiary access link (opens a separate tab)';
 const copyLink=taskButton('creator-copy-beneficiary-link','Copy Beneficiary Access Link',async()=>{try{current();await navigator.clipboard.writeText(beneficiary.href);current();copyLink.textContent='Gift link copied';}catch{copyLink.textContent='Copy unavailable — use the link below';}},{secondary:true});
 const giftOverview=document.createElement('section');giftOverview.id='creator-handoff-gift';const original=document.createElement('p');original.textContent='Original gift: '+bitcoinAmount(p.totalSats)+' BTC · '+(giftValuation?historicalUSD(p.totalSats,giftValuation):'Original USD unavailable');giftOverview.append(original);
 const releaseTable=document.createElement('table');const releaseHead=document.createElement('thead');const hrow=document.createElement('tr');for(const text of ['Date (UTC)','Bitcoin','Original USD']){const cell=document.createElement('th');cell.textContent=text;hrow.append(cell);}releaseHead.append(hrow);releaseTable.append(releaseHead);const releaseBody=document.createElement('tbody');
 for(const [releaseIndex,release]of p.releases.entries()){const row=document.createElement('tr');for(const text of [release.date,bitcoinAmount(release.amountSats)+' BTC',originalUSD[releaseIndex]]){const cell=document.createElement('td');cell.textContent=text;row.append(cell);}releaseBody.append(row);}releaseTable.append(releaseBody);const releaseScroll=document.createElement('div');releaseScroll.className='creator-release-scroll';releaseScroll.append(releaseTable);giftOverview.append(releaseScroll);handoff.insertBefore(giftOverview,handoff.children[2]);
 const paper=document.createElement('article');paper.id='customer-gift-print';paper.setAttribute('aria-label','Printable gift summary');
 const add=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;paper.append(e);return e;};
 // Printed words are handwritten only: never create a digital word input or store words.
 paper.dataset.releaseCount=String(p.releases.length);if(p.releases.length>12)paper.classList.add('gift-card-dense');
 const masthead=document.createElement('header');masthead.className='gift-card-masthead';
 const standardLogo=document.createElement('img');standardLogo.src='./assets/professional-logo.png';standardLogo.alt='bc1q21 Professional logo';standardLogo.className='gift-card-bc1q21-logo';
 // Read the existing RAM profile directly: print identity must not depend on
 // which screen/header happened to render first. Treat every field as text.
 let printProfile=null;try{const value=JSON.parse(creatorMemory.getItem('bc1q21-professional-profile-draft')||'null');if(typeof value?.business==='string'&&value.business.trim())printProfile=value;}catch{}
 if(printProfile){const identity=document.createElement('div');identity.className='print-practice-identity';const name=document.createElement('strong');name.textContent=printProfile.business.trim().slice(0,100);identity.append(name);for(const key of ['contact','address','email','phone'])if(typeof printProfile[key]==='string'&&printProfile[key].trim()){const line=document.createElement('div');line.textContent=printProfile[key].trim().slice(0,300);identity.append(line);}masthead.append(identity);
  if(typeof printProfile.logoData==='string'&&printProfile.logoData.length<400000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(printProfile.logoData)){const logo=document.createElement('img');logo.className='brand-logo';logo.src=printProfile.logoData;logo.alt=printProfile.business.trim().slice(0,100);masthead.prepend(logo);}else masthead.prepend(standardLogo);
 }else{masthead.append(standardLogo);const name=document.createElement('strong');name.textContent='bc1q21';masthead.append(name);}
 paper.append(masthead);
 if(printProfile)add('p','Prepared by the named business. bc1q21 provides the software and has not verified this business.');
 const personalizedLogo=masthead.querySelector('.brand-logo'),identity=masthead.querySelector('.print-practice-identity');
 if(personalizedLogo&&identity){const sizeLogo=()=>{const height=Math.max(48,Math.min(120,identity.getBoundingClientRect().height||72));personalizedLogo.style.setProperty('--gift-logo-height',height+'px');};new ResizeObserver(sizeLogo).observe(identity);window.addEventListener('beforeprint',sizeLogo);personalizedLogo.addEventListener('load',sizeLogo);queueMicrotask(sizeLogo);}

 add('h1','Your Bitcoin gift');add('p','Gift principal: '+bitcoinAmount(p.totalSats)+' BTC').className='gift-card-principal';if(giftValuation)add('p','Original gift value: '+historicalUSD(p.totalSats,giftValuation)+' (creator-recorded reference; not an independently authenticated market attestation).');
 v.summaryCreatedAt??=new Date().toISOString();add('p','Gift card created: '+new Date(v.summaryCreatedAt).toLocaleDateString('en-GB',{timeZone:'UTC'})+' (UTC) · '+customerNetwork.label).className='gift-card-meta';
 add('p','SIGNED — NOT BROADCAST. This card is not proof of confirmed funding.').id='gift-print-status';const schedule=document.createElement('table'),thead=document.createElement('thead'),header=document.createElement('tr');
 for(const text of ['Release','Date (UTC)','BTC','Original USD']){const th=document.createElement('th');th.scope='col';th.textContent=text;header.append(th);}thead.append(header);schedule.append(thead);
 const tbody=document.createElement('tbody');p.releases.forEach((release,i)=>{const tr=document.createElement('tr');for(const text of [i+1,release.date,bitcoinAmount(release.amountSats),originalUSD[i]]){const td=document.createElement('td');td.textContent=String(text);tr.append(td);}tbody.append(tr);});schedule.append(tbody);const totals=document.createElement('p');totals.className='gift-card-total';totals.textContent='Total: '+bitcoinAmount(p.totalSats)+' BTC · '+(giftValuation?historicalUSD(p.totalSats,giftValuation):'Original USD unavailable')+'. Original USD is the creator-recorded reference; Bitcoin amounts are fixed.';
 if(p.releases.length>12){const group=document.createElement('div');group.className='gift-card-schedules';const continued=document.createElement('table');continued.append(thead.cloneNode(true));const rest=document.createElement('tbody');while(tbody.rows.length>12)rest.append(tbody.rows[12]);continued.append(rest);schedule.setAttribute('aria-label','Releases 1 to 12');continued.setAttribute('aria-label','Remaining releases');group.append(schedule,continued);paper.append(group);}else paper.append(schedule);paper.append(totals);

 const access=document.createElement('section');access.className='gift-card-access';const accessTitle=document.createElement('h2');accessTitle.textContent='Access Your Bitcoin Gift';access.append(accessTitle);
 const qr=document.createElement('img');qr.id='gift-beneficiary-qr';qr.alt='QR code for the public beneficiary access URL';qr.dataset.publicUrl=recoveryURL;access.append(qr);
 const recovery=document.createElement('a');recovery.href=recoveryURL;recovery.textContent='Open your Bitcoin gift — scan the QR code, or select this link in the saved PDF.';recovery.className='gift-card-recovery-url';access.append(recovery);
 const instructions=document.createElement('p');instructions.textContent='Anyone with the link can view this gift’s schedule, amounts and public transaction history. Share it privately. To redeem, recover the dedicated wallet offline using its 12 words and connect only its public account. Never enter recovery words into the hosted website.';access.append(instructions);paper.append(access);
 add('h2','Gift wallet recovery words — write by hand').className='gift-card-words-title';
 const words=document.createElement('ol');words.className='gift-card-words';words.setAttribute('aria-label','Twelve blank lines for handwritten recovery words');
 for(let i=1;i<=12;i++){const line=document.createElement('li');line.dataset.wordNumber=String(i);const number=document.createElement('span');number.textContent=i+'.';number.className='gift-word-number';const blank=document.createElement('span');blank.className='gift-word-blank';blank.setAttribute('aria-hidden','true');line.append(number,blank);words.append(line);}paper.append(words);
 add('p','Keep this card private. Anyone with the 12 words can spend released Bitcoin and other unlocked funds. To keep released Bitcoin under your sole control, move it to a wallet only you control.').className='gift-card-warning';
 add('p','The 12 words are the sole secret required for supported independent emergency recovery. That recovery needs no Jade, specific manufacturer, creator session, gift identifier, printed card or bc1q21 service. Public protocol and offline recovery instructions are available in the Professional open-source repository.').className='gift-card-independent';
 const signatures=document.createElement('section');signatures.className='gift-card-signatures';const signatureTitle=document.createElement('h2');signatureTitle.textContent='Signatures (optional, handwritten)';signatures.append(signatureTitle);
 for(const label of ['Professional / advisor','Benefactor / gift giver','Joint benefactor / gift giver (if applicable)']){const line=document.createElement('p');line.textContent=label+' signature: ____________________    Date: ______________';signatures.append(line);}
 const signatureNote=document.createElement('p');signatureNote.textContent='Acknowledges participation in preparing the reviewed gift arrangement only. No custody, settlement guarantee or independently verified delivery is implied. Signatures are not required for Bitcoin recovery or redemption.';signatures.append(signatureNote);technical.append(signatures);
 for(const e of paper.querySelectorAll('[id]:not(#gift-print-status):not(#gift-beneficiary-qr)'))e.removeAttribute('id');document.body.append(paper);
 const print=$('print-summary');print.textContent='Download Your Gift Card (PDF)';print.disabled=true;
 const printStatus=document.createElement('p');printStatus.id='gift-card-preparation-status';printStatus.setAttribute('role','status');printStatus.textContent='Preparing your gift card…';
 const fallback=optionalControls('Trouble downloading?',[copyLink,beneficiary]);fallback.id='creator-gift-download-fallback';fallback.hidden=true;
 const fallbackHelp=document.createElement('p');fallbackHelp.textContent='Try downloading the PDF again. If it still fails, keep this beneficiary access link and your offline recovery words. The link does not include the personalized card.';fallback.querySelector('summary').after(fallbackHelp);
 print.onclick=()=>{
  try{requireCompletion();if(!creatorCompletionPresentation(w.submission.observation))throw Error('Gift funding verification needs attention');}catch{printStatus.textContent='Gift card download unavailable until the verified gift summary is current.';return;}
  try{
   const pdf=giftCardPDF(paper,recoveryURL);current();
   const objectURL=URL.createObjectURL(pdf),a=document.createElement('a');a.href=objectURL;a.download='bc1q21-beneficiary-gift-card.pdf';
   document.body.append(a);try{a.click();}finally{a.remove();setTimeout(()=>URL.revokeObjectURL(objectURL),120000);}
   printStatus.textContent='Download requested. Open the saved PDF to check your gift card before selecting Done.';fallback.hidden=false;
  }catch{
   try{current();}catch{printStatus.textContent='Gift card download unavailable until the verified gift summary is current.';return;}
   printStatus.textContent='The PDF could not be prepared. Try again, or retain the beneficiary access link below.';fallback.hidden=false;fallback.open=true;
  }
 };
 const shareHeading=document.createElement('h3');shareHeading.textContent='Your gift card';const shareHelp=document.createElement('p');shareHelp.textContent='Download the PDF to save, print or share from your device. Keep the recovery words offline.';const shareActions=document.createElement('div');shareActions.className='creator-handoff-actions';beneficiary.classList.add('customer-nav-control','secondary');print.classList.add('task-primary');shareActions.append(print);
 handoff.append(shareHeading,shareHelp,shareActions,printStatus,fallback,$('recipient-handoff-preview'));
 // Existing QR encoder; gift-only public script locator, never account exports or secrets.
 const qrCanvas=document.createElement('canvas');void Promise.resolve().then(()=>E.drawAddress(qrCanvas,recoveryURL)).then(async()=>{if(departed)return;qr.src=qrCanvas.toDataURL('image/png');await qr.decode();if(departed)return;print.disabled=!creatorCompletionPresentation(w.submission.observation);printStatus.textContent='Gift card ready to download. Write recovery words by hand only; never enter them here.';}).catch(()=>{printStatus.textContent='Gift card QR could not be prepared. Keep your beneficiary access link and offline recovery words.';fallback.hidden=false;fallback.open=true;});
 const saveGiftLink=taskButton('creator-export-gift-link','Save public beneficiary gift link',()=>{current();download('beneficiary-gift-link.json',{format:'professional-public-gift-link-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,url:recoveryURL,...(giftValuation?{valuation:giftValuation}:{})});},{secondary:true});
 const materials=optionalControls('Optional records',[saveGiftLink,$('creator-export-transaction'),$('creator-export-recovery')]);materials.classList.add('print-summary-details');const compatibility=document.createElement('p');compatibility.textContent='Recovery JSON uses historical internal format names, including regtest and unfunded-preview labels, for compatibility. These identify public wallet and plan structures, not the Bitcoin network or current funding status. The network/genesis fields and fresh chain verification are authoritative.';materials.append(compatibility);technical.append(materials);handoff.append(technical);
 // Completion acknowledges private backup/handoff responsibilities, never delivery.
 // It has no network submission path and optional downloads are not prerequisites.
 const requireCompletion=()=>{current();if(!completedGift(w.submission.observation)||(w.submission.observation.currentAvailable&&w.submission.observation.state!==w.submission.state)||w.submission.observation.txid!==v.receipt.txid||flow.current!=='handoff')throw Error('Return to the verified sent gift summary before finishing.');};
 completionNav=document.createElement('div');completionNav.id='creator-completion-navigation';completionNav.className='wizard-actions customer-task-navigation';completionNav.hidden=true;
 completionDialog=document.createElement('dialog');completionDialog.id='creator-completion-dialog';completionDialog.className='customer-finish-dialog';completionDialog.setAttribute('aria-labelledby','creator-completion-title');completionDialog.setAttribute('aria-describedby','creator-completion-description');
 const title=document.createElement('h2');title.id='creator-completion-title';title.textContent='Are you ready to finish?';completionDialog.append(title);
 const description=document.createElement('p');description.id='creator-completion-description';description.textContent='By choosing Confirm and finish, you acknowledge all of the following:';completionDialog.append(description);
 const responsibilities=document.createElement('ul');for(const text of [
  'I have securely recorded the dedicated gift wallet’s 12 recovery words.',
  'I have downloaded and safely saved the gift card, and checked that the PDF opens correctly (or retained the beneficiary access link if the download failed).',
  'I understand that the beneficiary must receive the recovery words privately.',
  'I understand that anyone retaining the recovery words retains control of the gift, subject to its Bitcoin time locks.'
 ]){const li=document.createElement('li');li.textContent=text;responsibilities.append(li);}completionDialog.append(responsibilities);
 const explanation=document.createElement('p');explanation.textContent='This is your acknowledgement, not independent verification of beneficiary delivery. Optional technical downloads are not required. Finishing clears this browser’s temporary creator information and returns you to bc1q21.com.';completionDialog.append(explanation);
 const choices=document.createElement('div');choices.className='wizard-actions';
 const cancel=taskButton('creator-completion-cancel','Go Back',()=>completionDialog.close(),{secondary:true});cancel.classList.add('customer-back');cancel.autofocus=true;
 const finish=taskButton('creator-completion-confirm','Confirm and finish',()=>{try{
  if(!completionDialog.open||departed)return;requireCompletion();
  // Stop callbacks before clearing authority; leave exact exported/chain data untouched.
  departed=true;monitor?.stop('Creator session finished');completionDialog.close();
  creatorSession.planReviewNavigation.clear();creatorSession.values.clear();delete creatorSession.giftValuation;delete creatorSession.savedCreatorFiles;delete creatorSession.retainedGiftContext;creatorSession.workflow={};creatorSession.revision++;
  const message=document.createElement('p');message.textContent='Creator session finished. Private beneficiary delivery has not been independently verified.';
  const home=document.createElement('a');home.href='https://bc1q21.com/';home.target='_top';home.textContent='Return to bc1q21.com';document.body.replaceChildren(message,home);
  window.top.location.replace('https://bc1q21.com/');
 }catch(e){if(!departed)$('next-action').textContent='Unable to finish: '+e.message;}});finish.classList.add('customer-forward');choices.append(cancel,finish);completionDialog.append(choices);
 const done=taskButton('creator-done','Done',()=>{try{requireCompletion();if(!completionDialog.open)completionDialog.showModal();}catch(e){$('next-action').textContent='Unable to finish: '+e.message;}});done.classList.add('customer-forward');completionNav.append(done);
 completionDialog.addEventListener('close',()=>{if(!departed&&!completionNav.hidden)done.focus();});
 for(const node of document.querySelectorAll('main>.wizard-bar-journey,main>nav'))node.remove();
 flow.root.append(completionNav,completionDialog);

 if(w.submission.attempted||w.submission.observedExisting){
  send.disabled=true;backReview.hidden=false;flow.show('confirmation',{focus:false});$('summary').textContent='Previously observed '+w.submission.state+'. Check current confirmation; do not resend.';$('finish-notice').textContent='A prior submission observation is retained. It is not a fresh confirmation.';unavailable('Rechecking retained transaction evidence; no resubmission.');startConfirmation();
 }
 if(!v.importedSigned&&consentValid()&&!w.creatorSendConsent.started&&!w.submission.attempted&&!w.submission.observedExisting){
  const approvedGrant=w.creatorSendConsent;approvedGrant.started=true;send.disabled=true;flow.show('confirmation',{focus:false});
  queueMicrotask(async()=>{automatic=true;automaticGrant=approvedGrant;try{current();if(!consentValid())throw Error('Exact signing and sending authorization expired');const turn=++observationEpoch;const result=await network.submit({raw:v.rawTransactionHex,state:w.submission,revalidate,beforeSubmit:()=>{current();if(automatic&&!consentValid())throw Error('Exact signing and sending authorization expired or changed before submission');return true;}});current();show(result,turn);}catch(e){unavailable(e.message,true,e);}finally{automatic=false;automaticGrant=null;if(!departed&&(w.submission.attempted||w.submission.observedExisting)&&w.submission.state!=='CONFIRMED')startConfirmation();}});
 }


}catch(e){$('summary').textContent='SIGNED status unavailable: '+e.message;flow.root.append(taskButton('creator-return-plan','Return to gift planning',()=>location.assign('./retail-mirror/index.html'),{secondary:true}));}

queueMicrotask(()=>document.documentElement.removeAttribute('data-customer-loading'));
