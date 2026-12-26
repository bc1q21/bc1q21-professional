import {engine,plan,clearPrepared,customerNetwork,taskViews,taskButton,optionalControls,walletSecurityNotice,reportPrivateQrExposure} from './creator-browser-common.mjs';
import {cameraOwnership} from './camera-ownership.mjs';
export function installCustomerWalletSetup({onRegistered,onInvalidate,onBackgroundPause,onBackgroundResume}){
 const E=engine(),$=id=>document.getElementById(id),host=$('public-wallet-qr-import');
 const panel=document.createElement('section');panel.className='panel';panel.id='customer-wallet-setup';
 panel.innerHTML='<h3>Connect the dedicated gift wallet</h3><p>Create a fresh, independent 12-word wallet offline on Jade Plus for this gift. Use Single Sig, Native SegWit, account 0, without an additional BIP39 passphrase. Never enter or scan recovery words into this website.</p><p>Your personal wallet (Wallet A) only sends funds to this gift wallet (Wallet B). Do not import your personal wallet here.</p><p>Privately hand Wallet B’s same 12 words to the beneficiary. Those words control the entire wallet, including remaining funding, change and other gifts if reused. Anyone retaining a copy retains that control. Use a new wallet for each gift; handoff does not establish exclusive beneficiary control.</p><p id="wallet-account-summary" role="status"></p><div id="gift-public-import"></div><label>Import only an Export Xpub public QR image (PNG), or saved public frames (TXT) <input type="file" id="public-account-file" accept=".png,.txt"></label><div id="gift-address-check" hidden><ol id="gift-address-instructions"><li>On Jade Plus, exit Export Xpub and select Scan QR.</li><li>Scan the receiving-address QR below and compare the complete address displayed on Jade.</li><li>After Jade verifies the address and it matches, tick the confirmation below and click Continue.</li></ol><p id="gift-address-warning">Do not fund an address that Jade cannot successfully verify.</p><p id="gift-origin"></p><p id="gift-jade-address" style="overflow-wrap:anywhere"></p><canvas id="gift-verification-qr" width="240" height="240"></canvas><p id="gift-address-explanation"></p><label><input type="checkbox" id="gift-address-ack"> I confirm that Jade Plus verified the receiving address and that it matches the address displayed above.</label><p id="gift-address-status" role="status" hidden></p></div><p id="wallet-service-status" role="status"></p>';
 $('professional-wallet-setup').before(panel);$('gift-public-import').append(host);host.hidden=false;
 host.querySelector('p').textContent='On Jade Plus select Export Xpub. Scan only that public wallet QR; never Export Backup, SeedQR or CompactSeedQR. Public import is not a possession proof.';
 host.querySelectorAll('p')[1].textContent='Starting or stopping the camera preserves the imported gift account and any prepared transaction.';
 const serviceInput=$('independent-service');if(!customerNetwork.regtest)serviceInput.previousElementSibling.textContent='Independent Bitcoin service';panel.prepend(serviceInput.previousElementSibling,serviceInput,$('service-configuration-status'));
 // Keep old diagnostics and proof formats in source; they are not customer intake.
 $('professional-wallet-setup').hidden=true;
 $('coordinator-registration').closest('section').hidden=true;
 for(const id of ['coordinator-plan-status','inspect-coordinator-funding','construct-unsigned','unsigned-status','unsigned-review','handoff-jade','handoff-jade-status'])panel.append($(id));
 $('inspect-coordinator-funding').textContent='Check gift funding';$('inspect-coordinator-funding').disabled=true;
 $('handoff-jade').textContent='Continue to Jade Plus';
 $('unsigned-review').querySelector('.notice').textContent='Check these exact gift amounts and the fee. Hardware signing and local signature verification are still required; nothing has been broadcast.';
 $('unsigned-status').textContent='Connect the dedicated gift account and check its receiving address on Jade. No transaction has been prepared.';
 for(const id of ['diagnostic-qr','diagnostic-qr-status','diagnostic-signed-panel','review-ack-status'])$(id).hidden=true;
 const flow=taskViews(document.querySelector('main>.bar')||document.querySelector('main>header'));
 const connect=flow.add('wallet','Connect your Jade Plus','Create a fresh 12-word wallet offline on Jade Plus. Import only its public account; never import your personal wallet. Automatic public blockchain checks send the gift receiving address and your IP to the selected independent service, never recovery words, private keys or branding.',[
  walletSecurityNotice(),$('wallet-account-summary'),$('gift-public-import'),optionalControls('Alternative public wallet import',[$('public-account-file').closest('label')])]);
 const addressView=flow.add('address','Verify your receiving address on Jade Plus',customerNetwork.regtest?'Use Jade’s Testnet address representation for this Regtest device check. Funding instructions follow after verification.':'Verify this receiving address on your Jade Plus before funding.',[$('gift-address-check')]);
 const addressEvidence=document.createElement('p');addressEvidence.id='gift-address-evidence';addressEvidence.textContent='The checkbox records your report of a Jade device check, a procedural acknowledgement. This website does not independently verify hardware ownership. Exact transaction signatures are verified separately before sending.';
 const technical=optionalControls('Technical details',[$('wallet-account-summary'),$('gift-origin'),$('gift-address-explanation'),addressEvidence]);technical.id='gift-address-technical';addressView.append(technical);
 $('customer-payment-amount').closest('div').classList.add('customer-payment-summary');$('customer-address-qr').parentElement.classList.add('customer-payment-qr-area');
 $('customer-address-qr').parentElement.querySelector('strong').textContent=(customerNetwork.regtest?'Regtest':'Bitcoin')+' payment QR — amount included';$('copy-test-funding-address').textContent='Copy Address Only';
 const pay=flow.add('funding','Fund the dedicated gift wallet',(customerNetwork.regtest?'Send disposable Regtest Bitcoin only. ':'Send Bitcoin from your personal wallet. ')+'Anyone who keeps the 12 recovery words can spend the gift after its release dates, as well as any unlocked funds in the gift wallet. Send the amount shown to the dedicated gift address. Funding is checked about every 30 seconds; use Refresh funding now to check sooner. Your unsigned transaction opens for exact review when sufficient confirmed funding is verified. Nothing is signed or sent.',[
  $('customer-payment-amount').closest('div'),$('customer-address-qr').parentElement,$('customer-payment-address'),$('copy-test-funding-address').parentElement,$('customer-funding-status'),$('construct-unsigned'),$('unsigned-status')]);
 const controls=optionalControls('Bitcoin service and read-only checks',[serviceInput.previousElementSibling,serviceInput,$('creator-use-service'),$('service-configuration-status'),$('inspect-coordinator-funding')]);controls.open=true;
 const advanced=flow.add('advanced','Advanced settings','Change the independent Bitcoin service only when needed. Changes require fresh verification; this screen cannot authorize signing or sending.',[controls]);
 let advancedReturn='wallet';
 const footer=document.querySelector('main>footer')||document.createElement('footer');footer.id='creator-workflow-footer';footer.style.fontSize='.85rem';footer.style.marginTop='20px';
 const advancedLink=document.createElement('a');advancedLink.id='gift-advanced-link';advancedLink.href='#creator-advanced-settings';advancedLink.textContent='Advanced settings';advancedLink.style.color='#375b6e';advancedLink.setAttribute('aria-controls','creator-advanced-settings');advanced.id='creator-advanced-settings';
 advancedLink.onclick=event=>{event.preventDefault();if(!['wallet','address','funding'].includes(flow.current))return;advancedReturn=flow.current;controls.open=true;cameras.stop();flow.show('advanced');};footer.append(advancedLink);document.querySelector('main').append(footer);
 advanced.append(taskButton('gift-advanced-back','Back',()=>flow.show(advancedReturn),{secondary:true}));
 // Keep actionable status in the current task, before its final navigation.
 const showTask=flow.show;flow.show=(name,options)=>{flow.get(name).append($('public-wallet-camera-status'),$('coordinator-plan-status'));showTask(name,options);footer.hidden=name==='advanced';advancedLink.setAttribute('aria-expanded',String(name==='advanced'));};
 const addressContinue=taskButton('gift-address-continue','Continue',()=>{try{E.requireGiftAddressAcknowledgement(creatorSession.workflow.registration,plan());fundingEntered=true;flow.show('funding');void Promise.resolve(onRegistered(creatorSession.workflow.registration)).catch(e=>status(e.message));}catch(e){status(e.message);}});addressContinue.disabled=true;addressContinue.setAttribute('aria-label','Continue to funding');addressView.append(addressContinue);
 addressView.append(taskButton('gift-address-back','Back',()=>{cameras.stop();flow.show('wallet');},{secondary:true}));
 pay.append(taskButton('gift-funding-back','Back',()=>{fundingEntered=false;onBackgroundPause?.();flow.show('address');},{secondary:true}));
 connect.append(taskButton('gift-plan-back','Back',()=>{if(creatorSession.workflow.verified){status('A signed gift is retained. Resume its signed review; its plan cannot be replaced here.');return;}onBackgroundPause?.();cameras.stop();creatorSession.planReviewNavigation?.requestReturn();location.assign('./retail-mirror/index.html');},{secondary:true}));
 for(const old of document.querySelectorAll('main>section'))old.hidden=true;panel.hidden=true;
 $('construct-unsigned').textContent='Refresh funding now';$('construct-unsigned').classList.add('task-primary');$('inspect-coordinator-funding').textContent='Refresh funding details — read only';
 for(const id of ['unsigned-review','handoff-jade','handoff-jade-status'])$(id).hidden=true;
 $('review-acknowledged').disabled=true;
 $('public-wallet-camera-status').textContent='';$('public-wallet-camera-status').hidden=true;flow.show('wallet',{focus:false});
 $('public-wallet-camera-start').textContent='Scan public wallet QR';
 const cameras=cameraOwnership();let candidate=null,binding=null,epoch=0,fileGeneration=0,disposed=false,fundingEntered=false;
 function forget(){
  const hadWallet=!!candidate||!!creatorSession.workflow.registration||!!creatorSession.workflow.prepared||!!creatorSession.workflow.verified;fundingEntered=false;
  epoch++;cameras.stop();clearPrepared();const w=creatorSession.workflow;
  for(const key of ['registration','funding','quote','handoff','submission','giftAccount'])delete w[key];
  creatorSession.revision++;candidate=null;binding=null;addressContinue.disabled=true;flow.show('wallet');
  $('gift-address-ack').checked=false;$('gift-address-check').hidden=true;
  $('construct-unsigned').disabled=true;$('inspect-coordinator-funding').disabled=true;$('handoff-jade').disabled=true;$('unsigned-review').hidden=true;
  $('customer-address-qr').hidden=true;$('copy-test-funding-address').disabled=true;$('copy-funding-payment').disabled=true;
  $('customer-payment-address').textContent='Verify the dedicated gift receiving address before funding.';
  $('customer-funding-status').textContent='Gift account changed. Address acknowledgement and fresh funding checks are required.';$('unsigned-status').textContent='No current transaction. Connect the gift account and check its receiving address.';
  onInvalidate?.({hadWallet});
 }
 function status(message){if(message===E.privateQrWarning){cameras.stop();reportPrivateQrExposure();}$('public-wallet-camera-status').textContent=message;$('public-wallet-camera-status').hidden=!message;}
 async function show(registration){
  const turn=epoch;candidate=registration;binding=E.giftReceivingDetails(candidate,plan());
  $('wallet-account-summary').textContent='Gift public account '+registration.account.masterFingerprintHex.toUpperCase()+' · '+registration.account.accountPath+'. Public derivation validated. A public export alone does not prove possession; actual gift signing is verified on the signing page.';
  $('gift-origin').textContent='Account '+binding.accountPath+' · receive '+binding.path;
  $('gift-jade-address').textContent='Check on Jade: '+binding.jadeAddress;
  $('gift-address-explanation').textContent=binding.network==='regtest'?'Regtest only: Jade’s Testnet address above represents the same output script as '+binding.address+'. Fund only the bcrt1 Regtest address after the device check. The tb1 address is for device verification only.':'Fund only the exact address after Jade confirms it.';
  $('gift-address-status').textContent='';$('gift-address-status').hidden=true;
  $('funding-receive-path').textContent=binding.path;for(const e of document.querySelectorAll('[data-account-receive-path]'))e.textContent=binding.path;$('funding-change-path').textContent=binding.accountPath+'/0/1';
  $('gift-address-ack').checked=false;$('gift-address-ack').disabled=true;$('gift-address-check').hidden=false;addressContinue.disabled=true;flow.show('address');
  const key=registration.wallet.creator;
  // This QR is for hardware verification, not a funding authorization.
  const canvas=document.createElement('canvas');await E.drawAddress(canvas,binding.jadeAddress);
  if(turn!==epoch||candidate!==registration||disposed)return;canvas.id='gift-verification-qr';$('gift-verification-qr').replaceWith(canvas);$('gift-address-ack').disabled=false;
  $('wallet-service-status').textContent='Service destination is bound to the approved '+customerNetwork.label+' build policy.';
 }
 async function accept(account){
  if(disposed)return;cameras.stop();
  try{
   const next=E.assembleGiftWallet({account,plan:plan()});if(creatorSession.retainedGiftContext&&E.accountIdentity(creatorSession.retainedGiftContext.account)!==E.accountIdentity(account))delete creatorSession.retainedGiftContext;
   if(creatorSession.workflow.verified){const expected=creatorSession.workflow.prepared?.discovery?.publicAccount;if(!expected||E.accountIdentity(account)!==E.accountIdentity(expected)){status('A signed gift is retained. A different account cannot replace it; resume or securely save that gift first.');return;}if(!creatorSession.workflow.registration){await show(next);status('Same signed gift retained. Report the receiving-address check again to continue; no new signature is required.');return;}}
   if(candidate&&E.accountIdentity(candidate.account)===E.accountIdentity(account)){const retained=creatorSession.workflow.registration;if(retained)E.requireGiftAddressAcknowledgement(retained,plan());flow.show(fundingEntered?'funding':'address');status('');return;}
   if(candidate&&!confirm('Replace the gift account? This clears its address acknowledgement, funding and transaction approvals.')){status('Replacement cancelled; gift state retained.');return;}
   forget();await show(next);status('');
  }catch(e){status('Public account rejected: '+e.message+'. No signing or payment authorized.');}
 }
 const camera=E.publicAccountReceiver({video:$('public-wallet-camera-video'),canvas:$('public-wallet-camera-canvas'),onAccount:accept,onStatus:t=>{if(camera.active||t===E.privateQrWarning||t.startsWith('Public export rejected:'))status(t);}});
 $('public-wallet-camera-start').classList.add('task-primary');$('public-wallet-camera-start').disabled=false;$('public-wallet-camera-start').textContent='Scan public wallet QR';
 $('public-wallet-camera-start').onclick=async()=>{fileGeneration++;try{$('public-wallet-camera-video').hidden=false;$('public-wallet-camera-video').style.display='block';$('public-wallet-camera-stop').disabled=false;status('Opening camera; gift account and transaction retained.');if(await cameras.start(camera))status('Camera active. Scan only the public account export.');}catch(e){status('Camera unavailable: '+e.message+'. Restart scanning; gift state retained.');}};
 $('public-wallet-camera-stop').onclick=()=>{cameras.stop();$('public-wallet-camera-stop').disabled=true;$('public-wallet-camera-video').hidden=true;$('public-wallet-camera-video').style.display='none';status('Camera stopped; gift account, address acknowledgement and transaction retained.');};
 $('public-account-file').onchange=async()=>{const turn=epoch,fileTurn=++fileGeneration;try{const account=await E.accountFromPublicFile($('public-account-file').files[0]);if(turn!==epoch||fileTurn!==fileGeneration||disposed)return;await accept(account);}catch(e){if(turn!==epoch||fileTurn!==fileGeneration||disposed)return;status(e.name==='PrivateQrExposureError'?E.privateQrWarning:'Public export rejected: '+e.message+'. Existing gift state retained.');}finally{if(fileTurn===fileGeneration)$('public-account-file').value='';}};
 $('gift-address-ack').onchange=async()=>{
  const expected=candidate,details=binding,turn=epoch;
  if(!expected||!details)return;
  if(!$('gift-address-ack').checked){addressContinue.disabled=true;fundingEntered=false;onBackgroundPause?.();
   if(creatorSession.workflow.verified){for(const k of ['registration','signing','handoff','acknowledgement'])delete creatorSession.workflow[k];}else{clearPrepared();for(const k of ['registration','funding','handoff','submission'])delete creatorSession.workflow[k];}creatorSession.revision++;
   $('construct-unsigned').disabled=true;$('inspect-coordinator-funding').disabled=true;$('handoff-jade').disabled=true;$('copy-test-funding-address').disabled=true;$('copy-funding-payment').disabled=true;$('customer-address-qr').hidden=true;$('unsigned-review').hidden=true;
   $('customer-payment-address').textContent='Address check withdrawn. Do not fund.';
   $('gift-address-status').hidden=false;$('gift-address-status').textContent=creatorSession.workflow.verified?'Address check withdrawn. Exact signed bytes retained, but continuation is blocked until you acknowledge the address again. No signature can be undone by this checkbox.':'Address check withdrawn. Funding and transaction approvals cleared.';
   $('unsigned-status').textContent='Address check withdrawn. Check the receiving address again before funding verification.';$('customer-funding-status').textContent='Address check withdrawn. Previous funding observations are not current.';onInvalidate?.();return;
  }
  try{
   const registration=E.acknowledgeGiftAddress(expected,plan(),{checked:true,address:details.address,jadeAddress:details.jadeAddress});
   E.requireGiftAddressAcknowledgement(registration,plan());
   creatorSession.workflow.registration=registration;creatorSession.workflow.giftAccount={...registration.account};creatorSession.workflow.serviceURL=serviceInput.value;
   if(turn!==epoch||candidate!==expected||creatorSession.workflow.registration!==registration)return;
   $('gift-address-status').textContent='';$('gift-address-status').hidden=true;addressEvidence.textContent='You reported Jade confirmed the exact receiving address. This is a procedural acknowledgement, not independently verified hardware ownership. Exact transaction signatures are verified separately before sending.';
   $('unsigned-status').textContent='Address check acknowledged by you. Click Continue to funding when ready; nothing has been signed or sent.';addressContinue.disabled=false;
  }catch(e){if(turn===epoch&&candidate===expected){$('gift-address-ack').checked=false;addressContinue.disabled=true;delete creatorSession.workflow.registration;$('gift-address-status').textContent='Address check not accepted: '+e.message;$('gift-address-status').hidden=false;}}
 };
 $('customer-import-public-wallet').disabled=false;$('customer-import-public-wallet').textContent='Connect dedicated gift wallet';$('customer-import-public-wallet').onclick=()=>{panel.scrollIntoView();$('public-wallet-camera-start').focus();};
 window.addEventListener('pagehide',()=>{disposed=true;cameras.stop();});
 const previous=creatorSession.workflow.registration;
 if(previous){try{E.requireGiftAddressAcknowledgement(previous,plan());candidate=previous;binding=E.giftReceivingDetails(previous,plan());void show(previous).then(async()=>{if(candidate===previous){$('gift-address-ack').checked=true;addressContinue.disabled=false;flow.show('address',{focus:false});addressEvidence.textContent='Your exact procedural address acknowledgement is retained in this open session. This is your report of the device check; transaction signature verification remains separate.';}}).catch(e=>status(e.message));}catch{forget();}}
 if(!previous&&creatorSession.retainedGiftContext){const retained=creatorSession.retainedGiftContext;if(retained.network!==E.networkProfile.id||(E.networkProfile.id==='mainnet'?retained.genesis!==E.networkProfile.genesis:retained.genesis&&retained.genesis!==E.networkProfile.genesis)){delete creatorSession.retainedGiftContext;status('Previous public account belongs to another network; import the intended gift account.');}else void accept(retained.account);}
 return {accept,invalidate:forget,flow,canFund:()=>fundingEntered};
}
