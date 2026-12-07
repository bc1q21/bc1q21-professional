import {ACTIVE_NETWORK} from './network-profiles.mjs';
import {reviewedFeeContext} from './bitcoin-fees.mjs';
import {engine,plan,guard,brand,rows,taskViews,taskButton,optionalControls,creatorOutputReference,reportPrivateQrExposure} from './creator-browser-common.mjs';
import {inspectIndependentFunding} from './creator-independent-service.mjs';
brand();const $=id=>document.getElementById(id),E=engine();let timer=null,camera=null,active=null,busy=false,pendingReturn=null,done=false,departed=false,handoff=null,renewal=false;
const w=creatorSession.workflow;let check,privateExposureRevision=0;
const flow=taskViews(document.querySelector('main>.bar')||document.querySelector('main>header'));
const review=flow.add('review','Review and authorize this gift transaction','Check every release date, output and exact fee. The action below acknowledges this exact review and authorizes Jade signing for fifteen minutes. It does not send Bitcoin.',[$('gift-summary'),$('schedule-panel'),$('transaction-review')]);
const sign=flow.add('sign','Scan the transaction with Jade','Scan this QR on Jade and check its outputs and fee before approving on the device.',[$('qr-panel')]);
const capture=flow.add('capture','Capture Jade’s signed response','After Jade has signed, show only its signed transaction QR to this camera, never Export Backup, SeedQR or CompactSeedQR. Verification is automatic; nothing is sent.',[$('camera'),$('camera-canvas'),$('scan'),$('stop'),$('camera-help'),$('verification')]);
flow.root.append($('status'));for(const section of document.querySelectorAll('main>section'))section.hidden=true;
const back=$('jade-back');back.textContent='Back';back.setAttribute('aria-label','Back to funding');flow.root.append(back);
back.addEventListener('click',()=>{active=null;delete w.signing;delete w.handoff;delete w.acknowledgement;stopQr();stopCamera();});
$('camera-help').textContent='Use the computer camera to capture Jade’s signed response. Verification is automatic; broadcast requires separate consent.';
$('scan').classList.add('task-primary');$('stop').classList.add('customer-nav-control','secondary');$('stop').hidden=true;
let authorize=null;
function stopQr(){if(timer)clearInterval(timer);timer=null;$('qr-panel').hidden=true;}
function stopCamera(message){camera?.stop();$('scan').hidden=false;$('stop').hidden=true;$('stop').disabled=true;$('camera-help').textContent=done?'Signed response verified; camera stopped.':'Camera stopped; exact transaction retained.';if(message)$('verification').textContent=message;}
function privateExposure(){privateExposureRevision++;active=null;delete w.signing;delete w.handoff;delete w.acknowledgement;handoff=null;stopCamera(E.privateQrWarning);stopQr();reportPrivateQrExposure();if(authorize){authorize.hidden=false;authorize.disabled=done;authorize.textContent='Renew authorization — SAME transaction';}renewal=true;}
function expired(){stopQr();authorize.hidden=false;authorize.disabled=done;authorize.textContent='Renew authorization — SAME transaction';renewal=true;$('status').textContent='Signing authorization expired; the exact transaction is retained. Explicit renewal is required.';$('verification').textContent='Authorization expired. The SAME transaction and any exact captured response are retained. Explicit renewal is required; do not sign again solely because time elapsed.';}
flow.show('review',{focus:false});
try{
 check=guard();
 const request=w.prepared,registration=w.registration,previous=w.funding;
 if(!request||!registration||!previous)throw Error('Return to funding and prepare the gift transaction');
 if(request.revision!==creatorSession.revision)throw Error('Prepared transaction revision changed');
 if(w.handoff&&w.handoff.digest!==request.requestDigest||w.acknowledgement!==undefined&&w.acknowledgement!==request.requestDigest)throw Error('Prior transaction acknowledgement changed');
 E.requireGiftAddressAcknowledgement(registration,plan());E.verifyServiceWallet(registration.wallet);E.verifyJadeRequest(request,request.requestDigest);
 if(E.canonical(request.plan)!==E.canonical(plan())||E.canonical(registration.wallet)!==E.canonical(request.wallet))throw Error('Prepared plan or wallet changed');
 const snapshot=E.canonical(request),walletSnapshot=E.canonical(registration),service=previous.url;
 renewal=!!(w.handoff||w.signing||w.acknowledgement);delete w.signing;delete w.handoff;delete w.acknowledgement;
 function context(){check();if(departed||w!==creatorSession.workflow||w.prepared!==request||w.registration!==registration||w.funding?.url!==service||request.revision!==creatorSession.revision||E.canonical(request)!==snapshot||E.canonical(registration)!==walletSnapshot)throw Error('Plan, wallet, service or exact transaction context changed');E.requireGiftAddressAcknowledgement(registration,plan());E.verifyServiceWallet(registration.wallet);E.verifyJadeRequest(request,request.requestDigest);if(active&&(w.signing!==active||w.handoff!==handoff||w.acknowledgement!==request.requestDigest||handoff.digest!==request.requestDigest))throw Error('Approved transaction context changed');}
 async function fresh(){context();const funding=await inspectIndependentFunding({allowUnconfirmed:true,url:service,wallet:registration.wallet,outpoints:request.intent.inputs.map(i=>({txid:i.txid,vout:i.vout})),engine:E,applicationOrigin:location.origin,includeFees:false});context();const rebuilt=E.prepareBetaCreation({network:ACTIVE_NETWORK,genesis:E.GENESIS,plan:plan(),wallet:registration.wallet,utxos:funding.utxos,...reviewedFeeContext(request),discovery:registration.discovery});if(rebuilt.unsigned.unsignedPsbtBase64!==request.unsigned.unsignedPsbtBase64)throw Error('Funding or fees changed. Return to funding and review again.');}
 function valid(a){return !!a&&!a.used&&Date.now()<a.expiresAt&&a.digest===request.requestDigest&&a.revision===creatorSession.revision;}
 rows('schedule-rows',request.plan.releases);$('schedule-panel').hidden=false;
 $('gift-summary').textContent=request.plan.releases.length+' '+(request.plan.releases.length===1?'release':'releases')+' · '+request.principalSats+' sats · unsigned, not broadcast';
 $('transaction-review-details').textContent='Principal '+request.principalSats+' sats; service '+request.serviceFeeSats+' sats to '+(registration.wallet.service.address||E.address(registration.wallet.service))+'; discovery '+request.discovery.valueSats+' sats to '+E.address(request.discovery.key)+' at '+request.discovery.key.path+'; mining '+request.feeSats+' sats; creator change '+request.changeSats+' sats to '+E.address(registration.wallet.change)+'.';
 const reference=creatorOutputReference(request,E);review.append(reference);
 const signingReference=document.createElement('details'),summary=document.createElement('summary');summary.textContent='Expected Jade outputs and mining fee';signingReference.append(summary,reference.cloneNode(true));signingReference.querySelector('[id]')?.removeAttribute('id');sign.prepend(signingReference);
 function backToReview(){try{context();stopQr();stopCamera();active=null;handoff=null;delete w.signing;delete w.handoff;delete w.acknowledgement;renewal=true;authorize.hidden=false;authorize.textContent='Review and renew SAME transaction signing';flow.show('review');$('status').textContent='Exact unsigned transaction and funding retained. Prior signing authorization revoked; review and explicitly authorize again.';}catch(e){$('status').textContent=e.message;}}
 sign.append(taskButton('creator-back-review','Back to review',backToReview,{secondary:true}));capture.append(taskButton('creator-capture-back-review','Back to review',backToReview,{secondary:true}));
 rows('jade-release-rows',request.intent.gifts);$('jade-release-schedule').hidden=false;$('transaction-review').hidden=false;
 const all=document.createElement('pre');all.textContent=JSON.stringify({commitment:request.requestDigest,outputs:request.intent},null,2);review.append(optionalControls('All destination scripts and transaction identity',[all]));
 $('status').textContent='Exact transaction ready for review. No signing or broadcast authorized.';
 authorize=taskButton('authorize-creator-signing',renewal?'Review and renew SAME transaction signing':'Approve this exact transaction for Jade signing',async()=>{
  if(busy||done||departed)return;const exposureRevision=privateExposureRevision;busy=true;authorize.disabled=true;
  try{
   context();if(renewal&&!confirm('Renew signing authorization for this SAME reviewed transaction only? Nothing will be sent.'))return;
   active=null;delete w.signing;delete w.acknowledgement;delete w.handoff;handoff=null;stopQr();
   await fresh();const qr=await E.unsignedQr(request);context();if(exposureRevision!==privateExposureRevision)throw Error('Security exposure cancelled pending authorization; review wallet security before renewing.');
   // One explicit action commits both facts after all asynchronous checks.
   // No render, navigation, camera callback or retry can mint this grant.
   const expiresAt=Date.now()+900000;
   handoff={digest:request.requestDigest,expiresAt,consumed:true};
   active={digest:request.requestDigest,revision:creatorSession.revision,expiresAt,used:false};
   w.acknowledgement=request.requestDigest;w.handoff=handoff;w.signing=active;renewal=true;
   let i=0,paused=false,delay=280;const tick=()=>{try{context();if(!valid(active)){expired();return;}if(!paused){$('qr').src=qr.images[i++%qr.images.length];$('frame-count').textContent='Frame '+((i-1)%qr.images.length+1)+' / '+qr.images.length;}}catch(e){active=null;delete w.signing;stopQr();authorize.hidden=false;$('status').textContent=e.message;}};
   tick();timer=setInterval(tick,delay);$('pause').onclick=()=>{paused=!paused;};$('qr-speed').onclick=()=>{clearInterval(timer);delay=delay===280?700:280;timer=setInterval(tick,delay);$('qr-speed-status').textContent=delay+' ms per frame';};
   $('qr-panel').hidden=false;$('scan').disabled=false;file.disabled=false;authorize.hidden=true;
   $('verification').textContent='Signing authorized for fifteen minutes for this exact transaction. Nothing broadcast.';
   $('status').textContent='Signing authorized for the exact reviewed transaction. Broadcast requires separate consent.';
   if(pendingReturn){flow.show('capture');const saved=pendingReturn;setTimeout(()=>returned(saved),0);}else flow.show('sign');
  }catch(e){active=null;delete w.signing;delete w.acknowledgement;delete w.handoff;stopQr();authorize.hidden=false;$('status').textContent='Authorization refused: '+e.message+'. No transaction sent.';}
  finally{busy=false;authorize.disabled=done;}
 });flow.root.append(authorize);
 const file=document.createElement('input');file.id='creator-signed-return';file.type='file';file.accept='.txt,.psbt';file.disabled=true;
 const label=document.createElement('label');label.textContent='Import saved signed response';label.append(file);capture.append(optionalControls('Use a saved signed response',[label]));
 async function returned(payload){
  if(busy||departed)return;busy=true;
  try{
   context();if(done)throw Error('Verified return already consumed');const result=E.verifyReturn(request,payload),consent=active;pendingReturn=new Uint8Array(payload);
   if(!valid(consent)){expired();$('verification').textContent='Exact signed response captured and retained, NOT accepted. Renew authorization for the SAME transaction.';return;}
   await fresh();context();if(active!==consent||!valid(consent)){expired();return;}
   consent.used=true;done=true;pendingReturn=null;w.verified={...result,requestDigest:request.requestDigest};stopQr();stopCamera();file.disabled=true;authorize.disabled=true;$('scan').disabled=true;
   $('status').textContent='SIGNED — NOT BROADCAST. Cryptographic verification passed locally.';
   location.assign('./finish-workspace.html');
  }catch(e){if(e.name==='PrivateQrExposureError')privateExposure();$('verification').textContent=e.name==='PrivateQrExposureError'?E.privateQrWarning:'Signed return rejected. It does not match the reviewed transaction or supported response format. Exact request retained; no broadcast.';}
  finally{busy=false;}
 }
 camera=E.createJadeSignedCameraReceiver({video:$('camera'),canvas:$('camera-canvas'),onStatus:t=>{if(t===E.privateQrWarning)privateExposure();if(!done&&!pendingReturn&&(camera?.active||t===E.privateQrWarning||t.startsWith('Signed QR rejected')))$('verification').textContent=t;},onSignedPsbt:returned});
 const captureButton=taskButton('creator-show-capture','Jade has signed — scan response',async()=>{try{context();if(!valid(active)){expired();return;}flow.show('capture');$('qr-panel').hidden=true;await camera.start();$('scan').hidden=true;$('stop').hidden=false;$('stop').disabled=false;}catch(e){stopCamera(e.message);}});sign.append(captureButton);
 $('scan').textContent='Scan signed response';$('scan').onclick=async()=>{try{context();if(done)throw Error('Transaction already verified');await camera.start();$('scan').hidden=true;$('stop').hidden=false;$('stop').disabled=false;}catch(e){stopCamera(e.message);}};
 $('stop').onclick=()=>stopCamera('Camera stopped. Exact request retained.');
 capture.append(taskButton('creator-back-qr','Back',()=>{stopCamera();if(valid(active)){flow.show('sign');$('qr-panel').hidden=false;}else expired();},{secondary:true}));
 file.onchange=async()=>{let bytes,selectedFile;try{const f=selectedFile=file.files[0];if(!f||f.size>500000)throw Error('Invalid signed-return file');bytes=new Uint8Array(await f.arrayBuffer());E.signedPayload(bytes);await returned(bytes);}catch(e){if(e.name==='PrivateQrExposureError')privateExposure();$('verification').textContent=e.name==='PrivateQrExposureError'?E.privateQrWarning:'Unsupported signed response. Select only Jade’s signed transaction file.';}finally{bytes?.fill(0);if(file.files[0]===selectedFile)file.value='';}};
 window.addEventListener('pagehide',()=>{departed=true;active=null;pendingReturn=null;stopQr();stopCamera();file.disabled=true;});
}catch(e){$('status').textContent='Review unavailable: '+e.message;}

queueMicrotask(()=>document.documentElement.removeAttribute('data-customer-loading'));
