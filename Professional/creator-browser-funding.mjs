import {transactionNetwork} from './browser-transaction-network.mjs';
import {readServiceText} from './bitcoin-service-evidence.mjs';
import {boundedMonitor} from './customer-background.mjs';
import {independentServiceURL} from './creator-independent-service.mjs';
import {feeDecision,reviewedFeeContext} from './bitcoin-fees.mjs';
import {ACTIVE_NETWORK,requireHostedTransactionNetwork} from './network-profiles.mjs';
import {installCustomerWalletSetup} from './creator-wallet-setup.browser.mjs';
import {inspectExistingCreatorGift,inspectIndependentFunding} from './creator-independent-service.mjs';
import {engine,plan,guard,brand,customerNetwork,bitcoinAmount,rows,clearPrepared} from './creator-browser-common.mjs';
brand();const $=id=>document.getElementById(id),E=engine();let departed=false,working=false,monitor=null,committedService=null,serviceEditing=false,qrEpoch=0,paymentFee=null,paymentRequest=null,walletSetup=null;
$('independent-service').value=customerNetwork.service;if(creatorSession.retainedGiftContext?.network===ACTIVE_NETWORK&&(ACTIVE_NETWORK==='regtest'?!creatorSession.retainedGiftContext.genesis||creatorSession.retainedGiftContext.genesis===E.GENESIS:creatorSession.retainedGiftContext.genesis===E.GENESIS)&&creatorSession.retainedGiftContext.serviceURL)$('independent-service').value=independentServiceURL(creatorSession.retainedGiftContext.serviceURL,location.origin);
// One payment request drives the QR and both clipboard actions. This is public
// presentation only; a copy never authorizes or initiates any transaction.
function paymentCopyStatus(text){const status=$('customer-payment-copy-status');status.textContent=text;status.hidden=!text;}
function withholdPayment(){
 ++qrEpoch;paymentRequest=null;
 const canvas=$('customer-address-qr');canvas.hidden=true;delete canvas.dataset.paymentUri;
 $('copy-test-funding-address').disabled=true;$('copy-funding-payment').disabled=true;
 paymentCopyStatus('');
}
function currentPayment(request){
 return !!request&&!departed&&!serviceEditing&&request.revision===creatorSession.revision&&
  request.registration===creatorSession.workflow.registration&&request.url===committedService&&
  !creatorSession.workflow.prepared&&!creatorSession.workflow.verified&&walletSetup?.canFund();
}
async function copyPayment(includeAmount){
 const request=paymentRequest,button=$(includeAmount?'copy-funding-payment':'copy-test-funding-address'),canvas=$('customer-address-qr');
 if(button.disabled||canvas.hidden||canvas.dataset.paymentUri!==request?.uri||
    !currentPayment(request)||walletSetup.flow.current!=='funding')return;
 try{currentRegistration();if(ACTIVE_NETWORK==='mainnet')feeDecision(request.quote,{source:request.url});}
 catch{withholdPayment();paymentCopyStatus('Payment details need fresh verification. Refresh funding before copying.');return;}
 try{
  await navigator.clipboard.writeText(includeAmount?request.uri:request.address);
  if(paymentRequest===request)paymentCopyStatus(includeAmount?'Address and amount copied. Paste into your wallet and review both before sending.':'Address copied. Enter and review the displayed payment amount in your wallet.');
 }catch{if(paymentRequest===request)paymentCopyStatus('Unable to copy to the clipboard. Use the payment QR or enter the displayed address and amount in your wallet.');}
}
$('copy-funding-payment').onclick=()=>copyPayment(true);
$('copy-test-funding-address').onclick=()=>copyPayment(false);
async function paymentQR(registration,q,quote,operationCheck=()=>{}){
 withholdPayment();
 const turn=qrEpoch,address=E.address(registration.wallet.creator),uri='bitcoin:'+address+'?amount='+bitcoinAmount(q.estimatedTotalSats),canvas=document.createElement('canvas');
 const request=Object.freeze({registration,revision:creatorSession.revision,url:committedService,quote,address,uri});
 await E.drawAddress(canvas,uri);
 if(turn!==qrEpoch||!currentPayment(request))return;
 operationCheck();
 if(ACTIVE_NETWORK==='mainnet')feeDecision(quote,{source:request.url});
 canvas.id='customer-address-qr';canvas.setAttribute('aria-label','Payment QR including the required Bitcoin amount');canvas.dataset.paymentUri=uri;
 $('customer-address-qr').replaceWith(canvas);canvas.hidden=false;$('customer-qr-placeholder').hidden=true;
 paymentRequest=request;$('copy-test-funding-address').disabled=false;$('copy-funding-payment').disabled=false;
}
async function refreshMainnetPayment(registration,fetcher=fetch,operationCheck=()=>{},exposePayment=true){
 if(ACTIVE_NETWORK!=='mainnet')return;requireHostedTransactionNetwork();const check=pageGuard(),url=committedService,revision=creatorSession.revision;
 if(creatorSession.workflow.prepared||creatorSession.workflow.verified)throw Error('Exact transaction frozen');
 try{
  let quote=paymentFee?.registration===registration&&paymentFee.revision===revision&&paymentFee.url===url?paymentFee.quote:null;
  try{feeDecision(quote,{source:url});}catch{quote=await transactionNetwork({url,engine:E,applicationOrigin:location.origin,fetcher}).estimateFees();}
  check();operationCheck();if(serviceEditing||url!==committedService||creatorSession.workflow.registration!==registration)throw Error('Funding context changed');
  const estimate=feeDecision(quote,{source:url}).estimate,q=E.betaFundingQuote(plan(),{feeEstimate:estimate});paymentFee={quote,registration,revision,url};
  $('customer-payment-amount').textContent=bitcoinAmount(q.estimatedTotalSats)+' BTC ('+q.estimatedTotalSats+' sats)';
  $('customer-payment-breakdown').textContent='Principal '+plan().totalSats+'; service '+q.serviceFeeSats+'; discovery '+q.discoveryValueSats+'; estimated mining '+q.estimatedMiningFeeSats+' sats. Fee estimate checked '+new Date(quote.observedAt).toISOString()+'. Exact transaction review follows.';
  $('customer-payment-address').textContent=E.address(registration.wallet.creator);if(exposePayment){await paymentQR(registration,q,quote,operationCheck);}else{withholdPayment();$('customer-payment-amount').textContent='Existing payment detected — checking it now. Do not deposit again.';}check();operationCheck();
 }catch(e){check();operationCheck();paymentFee=null;withholdPayment();$('customer-payment-amount').textContent='Payment unavailable — do not fund yet: '+e.message;throw e;}
}
function fundingStatus(text){const node=$('customer-funding-status');node.textContent=text;node.classList.add('customer-monitor');node.setAttribute('aria-live','polite');node.dataset.monitoring=String(!!monitor&&!monitor.stopped&&!creatorSession.workflow.prepared&&!creatorSession.workflow.verified);message('');}
window.addEventListener('pagehide',()=>{departed=true;withholdPayment();monitor?.stop('Page closed');});
function pageGuard(){const check=guard();return ()=>{if(departed)throw Error('Funding page context changed');check();};}
const message=text=>{$('coordinator-plan-status').textContent=text;$('coordinator-plan-status').hidden=!text;};
function servicePresentation(){try{const url=independentServiceURL($('independent-service').value,location.origin);$('service-configuration-status').textContent='Selected service: '+url+'. Address format checked; chain and funding are checked automatically after your address acknowledgement. Editing pauses checks until you select Use this service.';}catch{$('service-configuration-status').textContent=(customerNetwork.regtest?'Enter a valid independent service URL. Use HTTPS or a loopback HTTP Regtest service; credentials and bc1q21 endpoints are not accepted.':'Enter a valid independent HTTPS Bitcoin service URL. Credentials and bc1q21 endpoints are not accepted.');}}
servicePresentation();$('independent-service').addEventListener('input',servicePresentation);
function unlock(){const w=creatorSession.workflow;if(serviceEditing)return;$('construct-unsigned').disabled=!w.registration;$('inspect-coordinator-funding').disabled=!w.registration;if(w.registration){$('construct-unsigned').textContent='Refresh funding now';for(let n=$('construct-unsigned').parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;}}
function reset(){withholdPayment();monitor?.stop('Inputs changed');$('customer-funding-status').textContent='Inputs changed. Previous funding observations are not current; verify again.';$('unsigned-status').textContent='No current transaction review. Fresh verification is required.';creatorSession.revision++;clearPrepared();delete creatorSession.workflow.funding;$('unsigned-review').hidden=true;$('handoff-jade').disabled=true;$('review-acknowledged').checked=false;}
function outpoints(){const text=$('coordinator-outpoints').value.trim();if(!text)return [];return text.split(/\r?\n/).map(line=>{const m=line.trim().match(/^([a-f0-9]{64}):(0|[1-9][0-9]*)$/);if(!m)throw Error('Use TXID:output-index per line');return {txid:m[1],vout:Number(m[2])};});}
function currentRegistration(){const r=creatorSession.workflow.registration;if(!r)throw Error('Connect the dedicated gift account and check its address on Jade first');E.requireGiftAddressAcknowledgement(r,plan());E.verifyServiceWallet(r.wallet);return r;}
async function inspect(includeFees=true,fetcher=fetch,operationCheck=()=>{},requiredSats=null){if(includeFees)withholdPayment();const check=pageGuard(),r=currentRegistration();const result=await inspectIndependentFunding({allowUnconfirmed:true,requiredSats,url:committedService,wallet:r.wallet,outpoints:outpoints(),engine:E,applicationOrigin:location.origin,includeFees,fetcher});check();operationCheck();if(serviceEditing)throw Error('Commit the selected service first');creatorSession.workflow.funding=result;if(!includeFees)return result;const q=E.betaFundingQuote(plan(),{feeEstimate:result.feeEstimate});$('customer-payment-amount').textContent=bitcoinAmount(q.estimatedTotalSats)+' BTC ('+q.estimatedTotalSats+' sats)';$('customer-payment-breakdown').textContent='Principal '+plan().totalSats+'; service '+q.serviceFeeSats+'; discovery '+q.discoveryValueSats+'; estimated mining '+q.estimatedMiningFeeSats+' sats. '+(result.feeEstimate?'Independent service estimate.':'Explicit fallback; not live.');const received=result.utxos.reduce((n,u)=>n+u.valueSats,0),shortfall=Math.max(0,q.estimatedTotalSats-received);if(shortfall&&!result.pendingOutputCount){$('customer-payment-amount').textContent='Existing verified funding: '+received+' sats. Additional estimate needed: '+bitcoinAmount(shortfall)+' BTC ('+shortfall+' sats). Do not repeat the full deposit.';await paymentQR(r,{...q,estimatedTotalSats:shortfall},result.feeQuote,operationCheck);}else{$('customer-payment-amount').textContent=shortfall?'An additional payment is pending. Checking eligibility automatically; do not deposit again.':'Existing verified funding: '+received+' sats. No additional deposit is required.';withholdPayment();}check();operationCheck();return result;}
function request(f,reviewed=null){const r=currentRegistration(),fee=reviewed?reviewedFeeContext(reviewed):(()=>{const d=feeDecision(f.feeQuote,{source:f.url});return {rate:d.rate,feeEstimate:d.estimate};})(),body={format:'professional-offline-signing-request-v1',network:ACTIVE_NETWORK,genesis:E.GENESIS,revision:creatorSession.revision,...E.prepareBetaCreation({network:ACTIVE_NETWORK,genesis:E.GENESIS,plan:plan(),wallet:r.wallet,utxos:f.utxos,...fee,discovery:r.discovery})};return {...body,requestDigest:E.digest(body)};}
function wire(id,fn){$(id)?.addEventListener('click',async()=>{const b=$(id);if(departed||working)return;working=true;const workflow=creatorSession.workflow,revision=creatorSession.revision;b.disabled=true;try{await fn();}catch(e){if(departed||workflow!==creatorSession.workflow||revision!==creatorSession.revision)return;if(workflow.prepared||workflow.verified){message(e.message+' Retained exact transaction is unchanged.');return;}$('handoff-jade').disabled=true;$('unsigned-review').hidden=true;$('customer-funding-status').textContent='Verification or preparation unavailable; no current transaction review. This action does not sign or send transactions.';$('unsigned-status').textContent='No current transaction review. Resolve the reported error before continuing.';message(e.message);}finally{working=false;if(departed)return;if(id==='construct-unsigned')b.disabled=!creatorSession.workflow.registration;else if(id==='handoff-jade'){const w=creatorSession.workflow;b.disabled=!w.prepared||w.acknowledgement!==w.prepared.requestDigest;}else b.disabled=id==='inspect-coordinator-funding'&&!creatorSession.workflow.registration;}});}
try{
 const p=plan(),q=E.betaFundingQuote(p);message('');$('status').textContent='Approved plan is held in this open application only.';$('total').textContent=String(p.totalSats);rows('releases',p.releases);$('details').hidden=false;
 const due=$('customer-payment-amount')||$('customer-required-btc');if(due)due.textContent=bitcoinAmount(q.estimatedTotalSats)+' BTC ('+q.estimatedTotalSats+' sats)';
 $('customer-funding-status').textContent='Connect the dedicated gift public account, then report checking its receiving address on Jade before funding. Nothing is signed or broadcast.';
 $('save-coordinator-plan').textContent='Review approved plan in memory';$('register-coordinator-wallet').textContent='Verify public wallet locally';
 $('customer-import-public-wallet').textContent='Open gift public-account connection';$('customer-import-public-wallet').onclick=()=>{$('public-wallet-pin').scrollIntoView();$('coordinator-registration').focus();};
 const w=creatorSession.workflow;if(w.registration||w.prepared||w.verified){$('independent-service').value=w.serviceURL||w.funding?.url||$('independent-service').value;if(w.registration)$('public-wallet-pin').value=w.registration.pin;message('Gift public account retained in this open application. Address acknowledgement and fresh funding checks are required before preparation.');}
 unlock();
}catch(e){message(customerNetwork.regtest||customerNetwork.enabled?e.message:'Mainnet transactions are disabled. Review public wallet information only; do not fund.');}
for(const id of ['independent-service','public-wallet-pin','coordinator-registration','coordinator-outpoints'])$(id).addEventListener('input',()=>{if(creatorSession.workflow.verified){if(id==='independent-service')$('independent-service').value=committedService;else if(id==='public-wallet-pin')$(id).value=creatorSession.workflow.registration?.pin||'';else $(id).value='';servicePresentation();message('Exact signed transaction retained. These edits cannot replace its provider, wallet or bytes. Resume the signed gift or securely save it before starting another gift.');return;}reset();if(id==='independent-service'){serviceEditing=true;$('construct-unsigned').disabled=true;}if(id==='public-wallet-pin'||id==='coordinator-registration'){delete creatorSession.workflow.registration;$('construct-unsigned').disabled=true;}message(id==='independent-service'?'Service edit paused automatic checks. Select Use this service to commit the provider; fresh verification is required.':'Inputs changed. Fresh verification and review are required.');});
wire('save-coordinator-plan',()=>{plan();message('Plan reviewed in browser memory. It is not saved to a server or browser storage.');});
wire('register-coordinator-wallet',async()=>{throw Error('Use the dedicated gift public-account intake above. Historical registration formats are not a customer funding shortcut.');});
async function displayRegistration(registration){
 requireHostedTransactionNetwork();E.requireGiftAddressAcknowledgement(registration,plan());E.verifyServiceWallet(registration.wallet);const wallet=registration.wallet,revision=creatorSession.revision;if(creatorSession.savedCreatorFiles){const records=creatorSession.savedCreatorFiles;restoreRecords([records.signed,records.recovery]);return;}
 const address=E.address(wallet.creator);withholdPayment();if(ACTIVE_NETWORK==='mainnet'){$('customer-payment-amount').textContent='Checking current fees…';$('customer-payment-address').textContent='Do not fund until the current estimate is ready.';}
 $('customer-funding-status').textContent='Receiving address checked by you; confirmed funding has not been checked. Transaction signing remains separate.';
 $('unsigned-status').textContent='';$('customer-payment-address').textContent=ACTIVE_NETWORK==='mainnet'?'Checking current fees; do not fund yet.':address;$('funding-test-address').textContent=address;$('funding-key-result').hidden=false;rows('gift-output-preview',plan().releases);
 $('service-public-key').value=wallet.service.publicKeyHex||wallet.service.address;$('jade-fingerprint').value=wallet.creator.masterFingerprintHex;
 if(creatorSession.workflow.prepared||creatorSession.workflow.verified){withholdPayment();fundingStatus(creatorSession.workflow.verified?'Existing SIGNED transaction retained. Do not fund or sign again; continue to its verified summary.':'Existing unsigned transaction retained. Do not deposit again; return to its exact review.');const w=creatorSession.workflow;E.verifyJadeRequest(w.prepared,w.prepared.requestDigest);if(w.verified){const exact=E.verifySignedBase64(w.prepared,w.verified.signedPsbtBase64);if(exact.txid!==w.verified.receipt.txid)throw Error('Signed transaction changed');location.assign('./finish-workspace.html');}else{delete w.signing;delete w.handoff;delete w.acknowledgement;location.assign('./jade-signing-workspace.html');}return;}if(ACTIVE_NETWORK==='mainnet'){unlock();startFunding();fundingStatus('Checking current fees and payment status automatically. Do not fund until the amount and payment QR are ready.');return;}if(creatorSession.workflow.registration!==registration||revision!==creatorSession.revision)return;withholdPayment();
 unlock();startFunding();fundingStatus('Checking existing funding and payment status automatically. Do not deposit again until verification completes. Nothing signed or sent.');
}
wire('inspect-coordinator-funding',async()=>{if(creatorSession.workflow.prepared||creatorSession.workflow.verified)throw Error('Exact transaction frozen; return to the plan for an explicit revision.');monitor?.stop('Explicit diagnostic read');const f=await inspect();$('customer-funding-status').textContent='Funding verified: '+f.utxos.reduce((s,u)=>s+u.valueSats,0)+' sats. This check does not sign or send transactions.';$('service-configuration-status').textContent='Selected '+customerNetwork.label+' service and genesis checked during this funding verification: '+f.url;$('unsigned-status').textContent='Funding verified. Prepare the unsigned gift transaction for exact review.';message('Read-only funding verified: '+f.utxos.reduce((s,u)=>s+u.valueSats,0)+' sats at height '+f.tip.height+'. '+(f.feeEstimate?'Independent fee estimate available.':'No live fee estimate; explicit fallback applies.'));unlock();});
async function prepare(f){
 if(serviceEditing||departed||creatorSession.workflow.prepared||creatorSession.workflow.verified)return;
 const check=pageGuard(),r=request(f);check();withholdPayment();creatorSession.workflow.prepared=r;
 monitor?.stop('Exact transaction frozen for review');
 message('Unsigned transaction prepared. Review exact outputs before authorizing Jade signing. Nothing sent.');
 location.assign('./jade-signing-workspace.html');
}
function startFunding(){
 if(!walletSetup?.canFund())return;if(monitor&&!monitor.stopped)return;if(serviceEditing||departed||!creatorSession.workflow.registration||creatorSession.workflow.prepared||creatorSession.workflow.verified)return;currentRegistration();
 const revision=creatorSession.revision,registration=creatorSession.workflow.registration,url=committedService;let historyAt=null;
 monitor=boundedMonitor({current:()=>!departed&&!serviceEditing&&revision===creatorSession.revision&&registration===creatorSession.workflow.registration&&url===committedService&&!creatorSession.workflow.prepared&&!creatorSession.workflow.verified,
 interval:30000,
 run:async op=>{currentRegistration();withholdPayment();
  // Lightweight confirmed-output hint; strict original evidence verification follows.
  const genesis=await op.fetch(url+'/block-height/0',{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});if(!genesis.ok||await readServiceText(genesis)!==E.GENESIS)throw Error('Bitcoin network/genesis mismatch');op.check();
  const response=await op.fetch(url+'/address/'+E.address(registration.wallet.creator)+'/utxo',{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('Funding status HTTP '+response.status);const text=await readServiceText(response);op.check();if(text.length>2000000)throw Error('Invalid funding response size');const list=JSON.parse(text);
  if(!Array.isArray(list)||list.length>1000)throw Error('Invalid funding response');
  for(const u of list)if(!u||!Number.isSafeInteger(u.value)||u.value<=0||typeof u.status?.confirmed!=='boolean')throw Error('Invalid funding output');
  if(historyAt===null||Date.now()-historyAt>=60000){fundingStatus('Checking existing funding and gift history before requesting any deposit…');const existing=await inspectExistingCreatorGift({network:transactionNetwork({url,engine:E,applicationOrigin:location.origin,fetcher:op.fetch}),registration,plan:plan(),engine:E});op.check();historyAt=Date.now();if(existing){withholdPayment();$('customer-payment-amount').textContent='Existing gift transaction found — do not deposit again.';fundingStatus('Existing gift '+existing.state+' · '+existing.txid+'. Original gift retained; no replacement or new funding requested.');const link=document.createElement('a');link.id='creator-existing-gift';link.href=existing.url||'./recipient-gift-specific-prototype.html';link.target='_blank';link.rel='noopener noreferrer';link.textContent='Open the existing gift and recovery';$('customer-funding-status').after(link);return true;}}
  await refreshMainnetPayment(registration,op.fetch,op.check,list.length===0);
  if(ACTIVE_NETWORK==='regtest'&&!list.length){await paymentQR(registration,E.betaFundingQuote(plan()),null,op.check);op.check();}op.check();
  if(!list.length){fundingStatus('Waiting for payment. No funding outputs detected. Automatic check about every 30 seconds.');return false;}
  const required=E.betaFundingQuote(plan(),{feeEstimate:ACTIVE_NETWORK==='mainnet'?feeDecision(paymentFee?.quote,{source:url}).estimate:null}).estimatedTotalSats;
  let f;try{f=await inspect(true,op.fetch,op.check,required);}catch(error){op.check();if(!error.waitForConfirmation)throw error;$('customer-payment-amount').textContent='Payment detected — do not deposit again. Waiting for confirmation or eligibility.';withholdPayment();fundingStatus(error.message+' Checking automatically while this page is open.');return false;}op.check();const received=f.utxos.reduce((sum,u)=>sum+u.valueSats,0),q=E.betaFundingQuote(plan(),{feeEstimate:f.feeEstimate,inputCount:f.utxos.length});
  if(received<q.estimatedTotalSats){fundingStatus(f.pendingOutputCount?'Funding verified: '+received+' sats, with an additional unconfirmed payment detected. Wait for confirmation; do not deposit again.':'Funding verified: '+received+' sats. Required estimate: '+q.estimatedTotalSats+' sats; waiting for sufficient funding.');return false;}
  fundingStatus((f.unconfirmedFunding?'Sufficient payment verified in the Bitcoin mempool; confirmation pending. ':'Sufficient confirmed funding verified. ')+'Preparing the unsigned transaction for your exact review.');await prepare(f);return true;
 },onError:e=>{const text='Automatic funding/preparation unavailable: '+e.message+'. Retry after resolving the problem; nothing signed or sent.';withholdPayment();if(ACTIVE_NETWORK==='mainnet'){$('customer-payment-amount').textContent=/fee|rate/i.test(e.message)?'Current fee estimate unavailable — do not fund yet.':'Funding verification unavailable — retain the existing deposit; do not send again.';fundingStatus(text);}else message('');},onStop:reason=>{withholdPayment();$('customer-funding-status').dataset.monitoring='false';if(reason!=='Complete'&&reason!=='Exact transaction frozen for review')$('unsigned-status').textContent=reason;}});
}
wire('construct-unsigned',async()=>{currentRegistration();if(creatorSession.workflow.verified||creatorSession.workflow.prepared)throw Error('Retained transaction cannot be replaced automatically. Return to the plan to explicitly revise it.');if(monitor&&!monitor.stopped)await monitor.checkNow();else startFunding();});
committedService=independentServiceURL($('independent-service').value,location.origin);
const apply=document.createElement('button');apply.id='creator-use-service';apply.type='button';apply.textContent='Use this service';$('independent-service').after(apply);
apply.onclick=()=>{try{const url=independentServiceURL($('independent-service').value,location.origin);if(url!==committedService)reset();committedService=url;serviceEditing=false;creatorSession.workflow.serviceURL=url;servicePresentation();unlock();startFunding();}catch(e){message(e.message);}};
$('service-configuration-status').after(document.createTextNode('Automatic public blockchain checks send the gift receiving address and your IP to the selected independent service. Recovery words, private keys and branding are never sent.'));
// Obsolete developer review controls cannot grant consent through a hidden path.
$('handoff-jade').disabled=true;$('review-acknowledged').disabled=true;
for(const id of ['derive-funding-key','scan-funding','inspect-funding','diagnostic-qr','diagnostic-scan','public-wallet-camera-start','network-fee','service-public-key','jade-fingerprint'])if($(id))$(id).disabled=true;

walletSetup=installCustomerWalletSetup({onRegistered:displayRegistration,onBackgroundPause:()=>{withholdPayment();monitor?.stop('Address-check review paused automatic progression');},onBackgroundResume:startFunding,onInvalidate:({hadWallet}={})=>{withholdPayment();monitor?.stop('Wallet or acknowledgement changed');message(hadWallet?'Wallet changed; funding, quotes, transactions and signing approvals invalidated.':'');}});

function restoreRecords(records){const registration=currentRegistration(),signed=records.find(r=>r.format==='professional-customer-held-signed-transaction-v1'),recovery=records.find(r=>r.format==='professional-public-recovery-v2');if(!signed||!recovery)throw Error('Original signed transaction and dedicated-wallet recovery record required');const w=creatorSession.workflow;if(w.prepared||w.verified)throw Error('A transaction is already retained. Resume it; do not replace it.');const restored=E.restoreSavedCreator({signed,recovery,registration,plan:plan(),revision:creatorSession.revision}),receipt=E.verifySignedBase64(restored.request,signed.signedPsbtBase64);if(receipt.txid!==signed.txid)throw Error('Signed identity changed');withholdPayment();monitor?.stop('Restore exact signed files');w.prepared=restored.request;w.verified={receipt,signedPsbtBase64:signed.signedPsbtBase64,rawTransactionHex:signed.rawTransactionHex,requestDigest:restored.request.requestDigest,importedSigned:true};w.funding={url:committedService};delete w.signing;delete w.handoff;delete w.acknowledgement;w.submission={network:ACTIVE_NETWORK,genesis:E.GENESIS,state:'PRIOR SUBMISSION UNKNOWN'};delete creatorSession.savedCreatorFiles;location.assign('./finish-workspace.html');}
queueMicrotask(()=>document.documentElement.removeAttribute('data-customer-loading'));
