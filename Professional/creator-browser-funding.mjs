import {transactionNetwork} from './browser-transaction-network.mjs';
import {readServiceText} from './bitcoin-service-evidence.mjs';
import {boundedMonitor} from './customer-background.mjs';
import {independentServiceURL} from './creator-independent-service.mjs';
import {feeDecision,reviewedFeeContext} from './bitcoin-fees.mjs';
import {ACTIVE_NETWORK,requireHostedTransactionNetwork} from './network-profiles.mjs';
import {installCustomerWalletSetup} from './creator-wallet-setup.browser.mjs';
import {inspectIndependentFunding} from './creator-independent-service.mjs';
import {engine,plan,guard,brand,customerNetwork,bitcoinAmount,rows,clearPrepared} from './creator-browser-common.mjs';
brand();const $=id=>document.getElementById(id),E=engine();let departed=false,working=false,monitor=null,committedService=null,serviceEditing=false,qrEpoch=0,paymentFee=null,walletSetup=null;
$('independent-service').value=customerNetwork.service;
async function paymentQR(registration,q){const revision=creatorSession.revision,turn=++qrEpoch,address=E.address(registration.wallet.creator),uri='bitcoin:'+address+'?amount='+bitcoinAmount(q.estimatedTotalSats),canvas=document.createElement('canvas');await E.drawAddress(canvas,uri);if(turn!==qrEpoch||revision!==creatorSession.revision||creatorSession.workflow.registration!==registration||departed)return;canvas.id='customer-address-qr';canvas.setAttribute('aria-label','Payment QR including the required Bitcoin amount');canvas.dataset.paymentUri=uri;$('customer-address-qr').replaceWith(canvas);canvas.hidden=false;$('customer-qr-placeholder').hidden=true;}
async function refreshMainnetPayment(registration,fetcher=fetch,operationCheck=()=>{}){
 if(ACTIVE_NETWORK!=='mainnet')return;requireHostedTransactionNetwork();const check=pageGuard(),url=committedService,revision=creatorSession.revision;
 if(creatorSession.workflow.prepared||creatorSession.workflow.verified)throw Error('Exact transaction frozen');
 try{
  let quote=paymentFee?.registration===registration&&paymentFee.revision===revision&&paymentFee.url===url?paymentFee.quote:null;
  try{feeDecision(quote,{source:url});}catch{quote=await transactionNetwork({url,engine:E,applicationOrigin:location.origin,fetcher}).estimateFees();}
  check();operationCheck();if(serviceEditing||url!==committedService||creatorSession.workflow.registration!==registration)throw Error('Funding context changed');
  const estimate=feeDecision(quote,{source:url}).estimate,q=E.betaFundingQuote(plan(),{feeEstimate:estimate});paymentFee={quote,registration,revision,url};
  $('customer-payment-amount').textContent=bitcoinAmount(q.estimatedTotalSats)+' BTC ('+q.estimatedTotalSats+' sats)';
  $('customer-payment-breakdown').textContent='Principal '+plan().totalSats+'; service '+q.serviceFeeSats+'; discovery '+q.discoveryValueSats+'; estimated mining '+q.estimatedMiningFeeSats+' sats. Fee estimate checked '+new Date(quote.observedAt).toISOString()+'. Exact transaction review follows.';
  $('customer-payment-address').textContent=E.address(registration.wallet.creator);await paymentQR(registration,q);check();operationCheck();$('copy-test-funding-address').disabled=false;
 }catch(e){check();operationCheck();paymentFee=null;$('customer-address-qr').hidden=true;$('copy-test-funding-address').disabled=true;$('customer-payment-amount').textContent='Current fee estimate unavailable — do not fund yet.';throw e;}
}
function fundingStatus(text){$('customer-funding-status').textContent=text;message(text);}
window.addEventListener('pagehide',()=>{departed=true;monitor?.stop('Page closed');});
function pageGuard(){const check=guard();return ()=>{if(departed)throw Error('Funding page context changed');check();};}
const message=text=>{$('coordinator-plan-status').textContent=text;};
function servicePresentation(){try{const url=independentServiceURL($('independent-service').value,location.origin);$('service-configuration-status').textContent='Selected service: '+url+'. Address format checked; chain and funding are checked automatically after your address acknowledgement. Editing pauses checks until you select Use this service.';}catch{$('service-configuration-status').textContent=(customerNetwork.regtest?'Enter a valid independent service URL. Use HTTPS or a loopback HTTP Regtest service; credentials and bc1q21 endpoints are not accepted.':'Enter a valid independent HTTPS Bitcoin service URL. Credentials and bc1q21 endpoints are not accepted.');}}
servicePresentation();$('independent-service').addEventListener('input',servicePresentation);
function unlock(){const w=creatorSession.workflow;if(serviceEditing)return;$('construct-unsigned').disabled=!w.registration;$('inspect-coordinator-funding').disabled=!w.registration;if(w.registration){$('construct-unsigned').textContent='Refresh funding now';for(let n=$('construct-unsigned').parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;}}
function reset(){monitor?.stop('Inputs changed');$('customer-funding-status').textContent='Inputs changed. Previous funding observations are not current; verify again.';$('unsigned-status').textContent='No current transaction review. Fresh verification is required.';creatorSession.revision++;clearPrepared();delete creatorSession.workflow.funding;$('unsigned-review').hidden=true;$('handoff-jade').disabled=true;$('review-acknowledged').checked=false;}
function outpoints(){const text=$('coordinator-outpoints').value.trim();if(!text)return [];return text.split(/\r?\n/).map(line=>{const m=line.trim().match(/^([a-f0-9]{64}):(0|[1-9][0-9]*)$/);if(!m)throw Error('Use TXID:output-index per line');return {txid:m[1],vout:Number(m[2])};});}
function currentRegistration(){const r=creatorSession.workflow.registration;if(!r)throw Error('Connect the dedicated gift account and check its address on Jade first');E.requireGiftAddressAcknowledgement(r,plan());E.verifyServiceWallet(r.wallet);return r;}
async function inspect(includeFees=true,fetcher=fetch,operationCheck=()=>{}){const check=pageGuard(),r=currentRegistration();const result=await inspectIndependentFunding({url:committedService,wallet:r.wallet,outpoints:outpoints(),engine:E,applicationOrigin:location.origin,includeFees,fetcher});check();operationCheck();if(serviceEditing)throw Error('Commit the selected service first');creatorSession.workflow.funding=result;if(!includeFees)return result;const q=E.betaFundingQuote(plan(),{feeEstimate:result.feeEstimate});$('customer-payment-amount').textContent=bitcoinAmount(q.estimatedTotalSats)+' BTC ('+q.estimatedTotalSats+' sats)';$('customer-payment-breakdown').textContent='Principal '+plan().totalSats+'; service '+q.serviceFeeSats+'; discovery '+q.discoveryValueSats+'; estimated mining '+q.estimatedMiningFeeSats+' sats. '+(result.feeEstimate?'Independent service estimate.':'Explicit fallback; not live.');await paymentQR(r,q);check();operationCheck();return result;}
function request(f,reviewed=null){const r=currentRegistration(),fee=reviewed?reviewedFeeContext(reviewed):(()=>{const d=feeDecision(f.feeQuote,{source:f.url});return {rate:d.rate,feeEstimate:d.estimate};})(),body={format:'professional-offline-signing-request-v1',network:ACTIVE_NETWORK,genesis:E.GENESIS,revision:creatorSession.revision,...E.prepareBetaCreation({network:ACTIVE_NETWORK,genesis:E.GENESIS,plan:plan(),wallet:r.wallet,utxos:f.utxos,...fee,discovery:r.discovery})};return {...body,requestDigest:E.digest(body)};}
function wire(id,fn){$(id)?.addEventListener('click',async()=>{const b=$(id);if(departed||working)return;working=true;const workflow=creatorSession.workflow,revision=creatorSession.revision;b.disabled=true;try{await fn();}catch(e){if(departed||workflow!==creatorSession.workflow||revision!==creatorSession.revision)return;if(workflow.prepared||workflow.verified){message(e.message+' Retained exact transaction is unchanged.');return;}$('handoff-jade').disabled=true;$('unsigned-review').hidden=true;$('customer-funding-status').textContent='Verification or preparation unavailable; no current transaction review. This action does not sign or send transactions.';$('unsigned-status').textContent='No current transaction review. Resolve the reported error before continuing.';message(e.message);}finally{working=false;if(departed)return;if(id==='construct-unsigned')b.disabled=!creatorSession.workflow.registration;else if(id==='handoff-jade'){const w=creatorSession.workflow;b.disabled=!w.prepared||w.acknowledgement!==w.prepared.requestDigest;}else b.disabled=id==='inspect-coordinator-funding'&&!creatorSession.workflow.registration;}});}
try{
 const p=plan(),q=E.betaFundingQuote(p);message('Connect the dedicated gift public account. Funding and fees are checked automatically after your address acknowledgement.');$('status').textContent='Approved plan is held in this open application only.';$('total').textContent=String(p.totalSats);rows('releases',p.releases);$('details').hidden=false;
 const due=$('customer-payment-amount')||$('customer-required-btc');if(due)due.textContent=bitcoinAmount(q.estimatedTotalSats)+' BTC ('+q.estimatedTotalSats+' sats)';
 $('customer-funding-status').textContent='Connect the dedicated gift public account, then report checking its receiving address on Jade before funding. Nothing is signed or broadcast.';
 $('save-coordinator-plan').textContent='Review approved plan in memory';$('register-coordinator-wallet').textContent='Verify public wallet locally';
 $('customer-import-public-wallet').textContent='Open gift public-account connection';$('customer-import-public-wallet').onclick=()=>{$('public-wallet-pin').scrollIntoView();$('coordinator-registration').focus();};
 const w=creatorSession.workflow;if(w.registration){$('independent-service').value=w.serviceURL||$('independent-service').value;$('public-wallet-pin').value=w.registration.pin;message('Gift public account retained in this open application. Address acknowledgement and fresh funding checks are required before preparation.');}
 unlock();
}catch(e){message(customerNetwork.regtest||customerNetwork.enabled?e.message:'Mainnet transactions are disabled. Review public wallet information only; do not fund.');}
for(const id of ['independent-service','public-wallet-pin','coordinator-registration','coordinator-outpoints'])$(id).addEventListener('input',()=>{reset();if(id==='independent-service'){serviceEditing=true;$('construct-unsigned').disabled=true;}if(id==='public-wallet-pin'||id==='coordinator-registration'){delete creatorSession.workflow.registration;$('construct-unsigned').disabled=true;}message('Inputs changed. Fresh verification and review are required.');});
wire('save-coordinator-plan',()=>{plan();message('Plan reviewed in browser memory. It is not saved to a server or browser storage.');});
wire('register-coordinator-wallet',async()=>{throw Error('Use the dedicated gift public-account intake above. Historical registration formats are not a customer funding shortcut.');});
async function displayRegistration(registration){
 requireHostedTransactionNetwork();E.requireGiftAddressAcknowledgement(registration,plan());E.verifyServiceWallet(registration.wallet);const wallet=registration.wallet,revision=creatorSession.revision;
 const address=E.address(wallet.creator);if(ACTIVE_NETWORK==='mainnet'){$('customer-address-qr').hidden=true;$('copy-test-funding-address').disabled=true;$('customer-payment-amount').textContent='Checking current fees…';$('customer-payment-address').textContent='Do not fund until the current estimate is ready.';}
 $('customer-funding-status').textContent='Receiving address checked by you; confirmed funding has not been checked. Transaction signing remains separate.';
 $('unsigned-status').textContent='Address acknowledgement retained. Funding is monitored automatically; no transaction has been prepared.';$('customer-payment-address').textContent=ACTIVE_NETWORK==='mainnet'?'Checking current fees; do not fund yet.':address;$('funding-test-address').textContent=address;$('funding-key-result').hidden=false;rows('gift-output-preview',plan().releases);
 $('service-public-key').value=wallet.service.publicKeyHex||wallet.service.address;$('jade-fingerprint').value=wallet.creator.masterFingerprintHex;
 $('copy-test-funding-address').onclick=()=>navigator.clipboard.writeText(address);if(ACTIVE_NETWORK==='mainnet'){unlock();startFunding();fundingStatus('Checking current fees and payment status automatically. Do not fund until the amount and payment QR are ready.');return;}await paymentQR(registration,E.betaFundingQuote(plan()));if(creatorSession.workflow.registration!==registration||revision!==creatorSession.revision)return;$('copy-test-funding-address').disabled=false;
 $('copy-test-funding-address').onclick=()=>navigator.clipboard.writeText(address);unlock();startFunding();fundingStatus('Waiting for payment to the acknowledged '+customerNetwork.label+' gift address. Checked automatically about every 30 seconds. Nothing signed or sent.');
}
wire('inspect-coordinator-funding',async()=>{if(creatorSession.workflow.prepared||creatorSession.workflow.verified)throw Error('Exact transaction frozen; return to the plan for an explicit revision.');monitor?.stop('Explicit diagnostic read');const f=await inspect();$('customer-funding-status').textContent='Confirmed funding verified: '+f.utxos.reduce((s,u)=>s+u.valueSats,0)+' sats. This check does not sign or send transactions.';$('service-configuration-status').textContent='Selected '+customerNetwork.label+' service and genesis checked during this funding verification: '+f.url;$('unsigned-status').textContent='Funding verified. Prepare the unsigned gift transaction for exact review.';message('Read-only funding verified: '+f.utxos.reduce((s,u)=>s+u.valueSats,0)+' sats at height '+f.tip.height+'. '+(f.feeEstimate?'Independent fee estimate available.':'No live fee estimate; explicit fallback applies.'));unlock();});
async function prepare(f){
 if(serviceEditing||departed||creatorSession.workflow.prepared||creatorSession.workflow.verified)return;
 const check=pageGuard(),r=request(f);check();creatorSession.workflow.prepared=r;
 monitor?.stop('Exact transaction frozen for review');
 message('Unsigned transaction prepared. Review exact outputs before authorizing Jade signing. Nothing sent.');
 location.assign('./jade-signing-workspace.html');
}
function startFunding(){
 if(!walletSetup?.canFund())return;if(monitor&&!monitor.stopped)return;if(serviceEditing||departed||!creatorSession.workflow.registration||creatorSession.workflow.prepared||creatorSession.workflow.verified)return;currentRegistration();
 const revision=creatorSession.revision,registration=creatorSession.workflow.registration,url=committedService;
 monitor=boundedMonitor({current:()=>!departed&&!serviceEditing&&revision===creatorSession.revision&&registration===creatorSession.workflow.registration&&url===committedService&&!creatorSession.workflow.prepared&&!creatorSession.workflow.verified,
 interval:30000,
 run:async op=>{currentRegistration();
  // Lightweight confirmed-output hint; strict original evidence verification follows.
  const genesis=await op.fetch(url+'/block-height/0',{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});if(!genesis.ok||await readServiceText(genesis)!==E.GENESIS)throw Error('Bitcoin network/genesis mismatch');op.check();
  const response=await op.fetch(url+'/address/'+E.address(registration.wallet.creator)+'/utxo',{credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  if(!response.ok)throw Error('Funding status HTTP '+response.status);const text=await readServiceText(response);op.check();if(text.length>2000000)throw Error('Invalid funding response size');const list=JSON.parse(text);
  if(!Array.isArray(list)||list.length>1000)throw Error('Invalid funding response');
  for(const u of list)if(!u||!Number.isSafeInteger(u.value)||u.value<=0||typeof u.status?.confirmed!=='boolean')throw Error('Invalid funding output');
  await refreshMainnetPayment(registration,op.fetch,op.check);op.check();
  if(!list.length){fundingStatus('Waiting for payment. No funding outputs detected. Automatic check about every 30 seconds.');return false;}
  if(!list.some(u=>u.status.confirmed)){fundingStatus('Payment detected; waiting for Bitcoin confirmation. Unconfirmed amounts are not yet verified for spending.');return false;}
  const f=await inspect(true,op.fetch,op.check);op.check();const received=f.utxos.reduce((sum,u)=>sum+u.valueSats,0),q=E.betaFundingQuote(plan(),{feeEstimate:f.feeEstimate});
  if(received<q.estimatedTotalSats){fundingStatus('Confirmed funding verified: '+received+' sats. Required estimate: '+q.estimatedTotalSats+' sats; waiting for sufficient funding.');return false;}
  fundingStatus('Sufficient confirmed funding verified. Preparing the unsigned transaction for your exact review.');await prepare(f);return true;
 },onError:e=>{const text='Automatic funding/preparation unavailable: '+e.message+'. Retry after resolving the problem; nothing signed or sent.';if(ACTIVE_NETWORK==='mainnet'){$('customer-address-qr').hidden=true;$('copy-test-funding-address').disabled=true;$('customer-payment-amount').textContent='Current fee estimate unavailable — do not fund yet.';fundingStatus(text);}else message(text);},onStop:reason=>{if(reason!=='Complete'&&reason!=='Exact transaction frozen for review')$('unsigned-status').textContent=reason;}});
}
wire('construct-unsigned',async()=>{currentRegistration();if(creatorSession.workflow.verified||creatorSession.workflow.prepared)throw Error('Retained transaction cannot be replaced automatically. Return to the plan to explicitly revise it.');if(monitor&&!monitor.stopped)await monitor.checkNow();else startFunding();});
committedService=independentServiceURL($('independent-service').value,location.origin);
const apply=document.createElement('button');apply.id='creator-use-service';apply.type='button';apply.textContent='Use this service';$('independent-service').after(apply);
apply.onclick=()=>{try{const url=independentServiceURL($('independent-service').value,location.origin);if(url!==committedService)reset();committedService=url;serviceEditing=false;creatorSession.workflow.serviceURL=url;servicePresentation();unlock();startFunding();}catch(e){message(e.message);}};
$('service-configuration-status').after(document.createTextNode('Automatic public blockchain checks send the gift receiving address and your IP to the selected independent service. Recovery words, private keys and branding are never sent.'));
// Obsolete developer review controls cannot grant consent through a hidden path.
$('handoff-jade').disabled=true;$('review-acknowledged').disabled=true;
for(const id of ['derive-funding-key','scan-funding','inspect-funding','diagnostic-qr','diagnostic-scan','public-wallet-camera-start','network-fee','service-public-key','jade-fingerprint'])if($(id))$(id).disabled=true;

walletSetup=installCustomerWalletSetup({onRegistered:displayRegistration,onBackgroundPause:()=>monitor?.stop('Address-check review paused automatic progression'),onBackgroundResume:startFunding,onInvalidate:({hadWallet}={})=>{monitor?.stop('Wallet or acknowledgement changed');message(hadWallet?'Wallet changed; funding, quotes, transactions and signing approvals invalidated.':'Gift public account connected. Check its receiving address on Jade.');}});
