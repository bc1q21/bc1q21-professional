import {independentServiceURL} from './creator-independent-service.mjs';
import {feeDecision,reviewedFeeContext} from './bitcoin-fees.mjs';
import {ACTIVE_NETWORK} from './network-profiles.mjs';
import {installCustomerWalletSetup} from './creator-wallet-setup.browser.mjs';
import {inspectIndependentFunding} from './creator-independent-service.mjs';
import {engine,plan,guard,brand,rows,clearPrepared} from './creator-browser-common.mjs';
brand();const $=id=>document.getElementById(id),E=engine();let departed=false,working=false;
window.addEventListener('pagehide',()=>{departed=true;});
function pageGuard(){const check=guard();return ()=>{if(departed)throw Error('Funding page context changed');check();};}
const message=text=>{$('coordinator-plan-status').textContent=text;};
function servicePresentation(){try{const url=independentServiceURL($('independent-service').value,location.origin);$('service-configuration-status').textContent='Selected service: '+url+'. Address format checked; chain and funding are checked only when you request verification.';}catch{$('service-configuration-status').textContent='Enter a valid independent service URL. Use HTTPS or a loopback HTTP Regtest service; credentials and bc1q21 endpoints are not accepted.';}}
servicePresentation();$('independent-service').addEventListener('input',servicePresentation);
function unlock(){const w=creatorSession.workflow;$('construct-unsigned').disabled=!w.registration;$('inspect-coordinator-funding').disabled=!w.registration;if(w.registration){$('construct-unsigned').textContent='Check payment and continue';for(let n=$('construct-unsigned').parentElement;n;n=n.parentElement)if(n.tagName==='DETAILS')n.open=true;}}
function reset(){$('customer-funding-status').textContent='Inputs changed. Previous funding observations are not current; verify again.';$('unsigned-status').textContent='No current transaction review. Fresh verification is required.';creatorSession.revision++;clearPrepared();delete creatorSession.workflow.funding;$('unsigned-review').hidden=true;$('handoff-jade').disabled=true;$('review-acknowledged').checked=false;}
function outpoints(){const text=$('coordinator-outpoints').value.trim();if(!text)return [];return text.split(/\r?\n/).map(line=>{const m=line.trim().match(/^([a-f0-9]{64}):(0|[1-9][0-9]*)$/);if(!m)throw Error('Use TXID:output-index per line');return {txid:m[1],vout:Number(m[2])};});}
function currentRegistration(){const r=creatorSession.workflow.registration;if(!r)throw Error('Connect the dedicated gift account and check its address on Jade first');E.requireGiftAddressAcknowledgement(r,plan());E.verifyServiceWallet(r.wallet);return r;}
async function inspect(includeFees=true){const check=pageGuard(),r=currentRegistration();const result=await inspectIndependentFunding({url:$('independent-service').value,wallet:r.wallet,outpoints:outpoints(),engine:E,applicationOrigin:location.origin,includeFees});check();creatorSession.workflow.funding=result;if(!includeFees)return result;const q=E.betaFundingQuote(plan(),{feeEstimate:result.feeEstimate});$('customer-payment-amount').textContent=(q.estimatedTotalSats/1e8).toFixed(8)+' BTC ('+q.estimatedTotalSats+' sats)';$('customer-payment-breakdown').textContent='Principal '+plan().totalSats+'; service '+q.serviceFeeSats+'; discovery '+q.discoveryValueSats+'; estimated mining '+q.estimatedMiningFeeSats+' sats. '+(result.feeEstimate?'Independent service estimate.':'Explicit fallback; not live.');return result;}
function request(f,reviewed=null){const r=currentRegistration(),fee=reviewed?reviewedFeeContext(reviewed):(()=>{const d=feeDecision(f.feeQuote,{source:f.url});return {rate:d.rate,feeEstimate:d.estimate};})(),body={format:'professional-offline-signing-request-v1',network:ACTIVE_NETWORK,genesis:E.GENESIS,revision:creatorSession.revision,...E.prepareBetaCreation({network:ACTIVE_NETWORK,genesis:E.GENESIS,plan:plan(),wallet:r.wallet,utxos:f.utxos,...fee,discovery:r.discovery})};return {...body,requestDigest:E.digest(body)};}
function wire(id,fn){$(id)?.addEventListener('click',async()=>{const b=$(id);if(departed||working)return;working=true;const workflow=creatorSession.workflow;b.disabled=true;try{await fn();}catch(e){if(departed||workflow!==creatorSession.workflow)return;clearPrepared();$('handoff-jade').disabled=true;$('unsigned-review').hidden=true;$('customer-funding-status').textContent='Verification or preparation unavailable; no current transaction review. This action does not sign or send transactions.';$('unsigned-status').textContent='No current transaction review. Resolve the reported error before continuing.';message(e.message);}finally{working=false;if(departed)return;if(id==='construct-unsigned')b.disabled=!creatorSession.workflow.registration;else if(id==='handoff-jade'){const w=creatorSession.workflow;b.disabled=!w.prepared||w.acknowledgement!==w.prepared.requestDigest;}else b.disabled=id==='inspect-coordinator-funding'&&!creatorSession.workflow.registration;}});}
try{
 const p=plan(),q=E.betaFundingQuote(p);$('status').textContent='Approved plan is held in this open application only.';$('total').textContent=String(p.totalSats);rows('releases',p.releases);$('details').hidden=false;
 const due=$('customer-payment-amount')||$('customer-required-btc');if(due)due.textContent=(q.estimatedTotalSats/1e8).toFixed(8)+' BTC ('+q.estimatedTotalSats+' sats)';
 $('customer-funding-status').textContent='Connect the dedicated gift public account, then report checking its receiving address on Jade before funding. Nothing is signed or broadcast.';
 $('save-coordinator-plan').textContent='Review approved plan in memory';$('register-coordinator-wallet').textContent='Verify public wallet locally';
 $('customer-import-public-wallet').textContent='Open gift public-account connection';$('customer-import-public-wallet').onclick=()=>{$('public-wallet-pin').scrollIntoView();$('coordinator-registration').focus();};
 const w=creatorSession.workflow;if(w.registration){$('independent-service').value=w.serviceURL||$('independent-service').value;$('public-wallet-pin').value=w.registration.pin;message('Gift public account retained in this open application. Address acknowledgement and fresh funding checks are required before preparation.');}
 unlock();
}catch(e){message(e.message);}
for(const id of ['independent-service','public-wallet-pin','coordinator-registration','coordinator-outpoints'])$(id).addEventListener('input',()=>{reset();if(id==='independent-service')creatorSession.workflow.serviceURL=$('independent-service').value;if(id==='public-wallet-pin'||id==='coordinator-registration'){delete creatorSession.workflow.registration;$('construct-unsigned').disabled=true;}message('Inputs changed. Fresh verification and review are required.');});
wire('save-coordinator-plan',()=>{plan();message('Plan reviewed in browser memory. It is not saved to a server or browser storage.');});
wire('register-coordinator-wallet',async()=>{throw Error('Use the dedicated gift public-account intake above. Historical registration formats are not a customer funding shortcut.');});
async function displayRegistration(registration){
 E.requireGiftAddressAcknowledgement(registration,plan());E.verifyServiceWallet(registration.wallet);const wallet=registration.wallet,revision=creatorSession.revision;
 const address=E.address(wallet.creator);
 $('customer-funding-status').textContent='Receiving address checked by you; confirmed funding has not been checked. Transaction signing remains separate.';
 $('unsigned-status').textContent='Address acknowledgement retained. Check gift funding next; no transaction has been prepared.';$('customer-payment-address').textContent=address;$('funding-test-address').textContent=address;$('funding-key-result').hidden=false;rows('gift-output-preview',plan().releases);
 $('service-public-key').value=wallet.service.publicKeyHex||wallet.service.address;$('jade-fingerprint').value=wallet.creator.masterFingerprintHex;
 const canvas=document.createElement('canvas');await E.drawAddress(canvas,address);if(creatorSession.workflow.registration!==registration||revision!==creatorSession.revision)return;canvas.id='customer-address-qr';$('customer-address-qr').replaceWith(canvas);canvas.hidden=false;$('customer-qr-placeholder').hidden=true;$('copy-test-funding-address').disabled=false;
 $('copy-test-funding-address').onclick=()=>navigator.clipboard.writeText(address);unlock();message('Dedicated gift account validated; you reported checking its receiving address on Jade. Fund only this isolated Regtest address from your external wallet. Actual gift signature verification remains pending.');
}
wire('inspect-coordinator-funding',async()=>{clearPrepared();const f=await inspect();$('customer-funding-status').textContent='Confirmed funding verified: '+f.utxos.reduce((s,u)=>s+u.valueSats,0)+' sats. This check does not sign or send transactions.';$('service-configuration-status').textContent='Selected Regtest service and genesis checked during this funding verification: '+f.url;$('unsigned-status').textContent='Funding verified. Prepare the unsigned gift transaction for exact review.';message('Read-only funding verified: '+f.utxos.reduce((s,u)=>s+u.valueSats,0)+' sats at height '+f.tip.height+'. '+(f.feeEstimate?'Independent fee estimate available.':'No live fee estimate; explicit fallback applies.'));unlock();});
wire('construct-unsigned',async()=>{
 if(creatorSession.workflow.verified&&!confirm('Replace the retained signed transaction with a fresh unsigned preparation? Save the verified transaction first.'))return;
 clearPrepared();const f=await inspect(),r=request(f);creatorSession.workflow.prepared=r;
 // Public preparation is not review acknowledgement or signing authority.
 // The next document verifies and displays it before a single explicit grant.
 message('Unsigned transaction prepared. Review exact outputs before authorizing Jade signing. Nothing sent.');
 location.assign('./jade-signing-workspace.html');
});
// Obsolete developer review controls cannot grant consent through a hidden path.
$('handoff-jade').disabled=true;$('review-acknowledged').disabled=true;
for(const id of ['derive-funding-key','scan-funding','inspect-funding','diagnostic-qr','diagnostic-scan','public-wallet-camera-start','network-fee','service-public-key','jade-fingerprint'])if($(id))$(id).disabled=true;

installCustomerWalletSetup({onRegistered:displayRegistration,onInvalidate:()=>{message('Wallet changed; funding, quotes, transactions and signing approvals invalidated.');}});
