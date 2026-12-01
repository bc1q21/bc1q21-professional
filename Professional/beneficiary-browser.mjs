import {validateOutspend} from './bitcoin-service-evidence.mjs';
import {boundedMonitor,readOperation,matchInWorker,claimAllSnapshot} from './customer-background.mjs';
import {taskViews,taskButton,optionalControls,customerNetwork} from './creator-browser-common.mjs';
import {independentServiceURL} from './creator-independent-service.mjs';
import {ACTIVE_NETWORK,ACTIVE_GENESIS} from './network-profiles.mjs';
import {cameraOwnership} from './camera-ownership.mjs';
import {transactionNetwork,submissionDescription} from './browser-transaction-network.mjs';
import {discoverBeneficiary,verifyBeneficiaryReleases,prepareBeneficiaryClaim} from './beneficiary-browser-engine.mjs';
const E=globalThis.bc1q21CreatorEngine,$=id=>document.getElementById(id);let account=null,releases=[],prepared=null,signed=null,authorization=null,animation=null,worker=null,version=0,busy=false,submission={network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS},preparedDigest=null,pendingReturn=null,preparedService=null;
const cameras=cameraOwnership();let committedService=customerNetwork.service,serviceEditing=false,discoveryMonitor=null,inventoryMonitor=null,confirmationMonitor=null,draft=null,draftTimer=null,draftOperation=null,departed=false,inventorySnapshot=0,refreshedClaim=null,fileGeneration=0;
const section=document.createElement('section');section.id='beneficiary-local';section.style.overflowWrap='anywhere';section.innerHTML='<h2>Recover and claim your gift</h2><p>Keep recovery words offline. Scan only the gift wallet’s public account export. This normal workflow uses air-gapped Jade signing; manufacturer-independent emergency recovery is documented separately. All working data stays in this open page.</p><label>Independent regtest service <input id="beneficiary-service" type="url" placeholder="http://127.0.0.1:18762" value="http://127.0.0.1:18762"></label><p id="beneficiary-service-status" role="status"></p><p><button id="beneficiary-account-scan">Scan Jade public account</button> <button id="beneficiary-account-stop">Stop account camera</button> <input id="beneficiary-account-file" type="file" accept=".png,.txt"></p><video id="beneficiary-video" playsinline muted></video><canvas id="beneficiary-canvas" hidden></canvas><p id="beneficiary-account-status" role="status">No wallet connected.</p><button id="beneficiary-discover">Find my gifts</button><details><summary>Optional: open a saved public recovery record</summary><input id="beneficiary-recovery-file" type="file" accept=".json"></details><p id="beneficiary-status" role="status">Funding and maturity not yet verified.</p><div id="beneficiary-releases"></div><button id="beneficiary-prepare">Prepare selected claim</button><p id="beneficiary-review"></p><button id="beneficiary-authorize" disabled>Review and authorize Jade claim signing</button><img id="beneficiary-qr" alt="Unsigned claim PSBT QR" hidden><button id="beneficiary-scan-return" disabled>Scan Jade signed response</button><button id="beneficiary-stop-return">Stop response camera</button><p id="beneficiary-camera-status" role="status">Camera starts and stops under your control. No camera timeout.</p><input id="beneficiary-signed-file" type="file" accept=".txt,.psbt" disabled><video id="beneficiary-signed-video" playsinline muted></video><canvas id="beneficiary-signed-canvas" hidden></canvas><button id="beneficiary-save" disabled>Save verified signed claim</button><button id="beneficiary-submit" disabled>Send verified claim — regtest only</button><button id="beneficiary-refresh" disabled>Refresh claim confirmation</button>';
document.querySelector('main>header').after(section);
$('beneficiary-service').value=customerNetwork.service;$('beneficiary-service').placeholder=customerNetwork.service;$('beneficiary-service').parentElement.firstChild.textContent='Independent '+customerNetwork.label+' service ';
if(!customerNetwork.regtest){const note=document.querySelector('main>.muted');if(note)note.textContent='Connect the dedicated gift wallet’s public account. Recovery words remain offline.'+(customerNetwork.enabled?'':' Mainnet transactions are disabled pending owner authorization.');}
$('beneficiary-submit').textContent='Send verified claim'+(customerNetwork.regtest?' — regtest only':'');$('beneficiary-qr').style.maxWidth='100%';for(const input of section.querySelectorAll('input'))input.style.maxWidth='100%';
// Retain old layouts as diagnostic material, but do not run the coordinator path.
for(const id of ['giftScheduleRows'])$(id)?.replaceChildren();$('giftTotal').textContent='No verified gifts';$('giftTotalContext').textContent='Connect the beneficiary public account and check Bitcoin.';
for(const legacy of document.querySelectorAll('main>section'))if(legacy.querySelector('#completeHandoffDigest,#selectedRelease,#startCamera'))legacy.hidden=true;
$('linkStatus').textContent='Identify gifts from your public account; a saved record is optional.';
const flow=taskViews(document.querySelector('main>header'));
const connect=flow.add('connect','Connect the gift wallet','Keep the gift wallet’s 12 words offline. Scan only its public account. Gift discovery automatically sends public address queries and your IP to the selected independent service. Recovery words, private keys and branding are never sent.',[
 $('beneficiary-account-status'),$('beneficiary-account-scan'),$('beneficiary-account-stop'),$('beneficiary-video'),$('beneficiary-canvas'),$('beneficiary-discover')]);
const imageLabel=document.createElement('label');imageLabel.textContent='Upload a public account QR image (PNG), or saved public frames (TXT)';imageLabel.append($('beneficiary-account-file'));connect.append(imageLabel);connect.append(optionalControls('Optional saved public recovery record',[$('beneficiary-recovery-file').closest('details')]));$('beneficiary-account-scan').textContent='Scan with computer camera';
connect.append(optionalControls('Independent service',[$('beneficiary-service').closest('label'),$('beneficiary-service-status')]));
const choose=flow.add('releases','Choose available releases','Select mature, unspent releases from one gift. Nothing is selected automatically.',[$('beneficiary-releases'),$('beneficiary-prepare')]);
const claimReview=flow.add('review','Review and authorize your claim','Check the payout, destination, locktime and exact mining fee. Authorize only this claim for Jade signing; sending requires separate consent.',[$('beneficiary-authorize')]);
const sign=flow.add('sign','Scan the claim with Jade','Check the payout, destination and fee on Jade before approving.',[$('beneficiary-qr')]);
const capture=flow.add('capture','Capture Jade’s signed response','Show the signed QR to the camera. Exact cryptographic verification is automatic, not permission to send.',[$('beneficiary-scan-return'),$('beneficiary-stop-return'),$('beneficiary-signed-video'),$('beneficiary-signed-canvas')]);
capture.append(optionalControls('Use a saved signed response',[$('beneficiary-signed-file')]));
const sendView=flow.add('send','Send your verified redemption','This exact claim is signed and verified, but not yet sent.',[$('beneficiary-submit'),$('beneficiary-save')]);
const confirmation=flow.add('confirmation','Check redemption confirmation','Check this exact transaction before refreshing your remaining releases.',[$('beneficiary-refresh')]);
flow.root.append($('beneficiary-status'),$('beneficiary-camera-status'));claimReview.insertBefore($('beneficiary-review'),$('beneficiary-authorize'));
for(const node of document.querySelectorAll('main>section'))node.hidden=true;
section.hidden=true;flow.show('connect',{focus:false});
$('beneficiary-prepare').textContent='Review selected releases';$('beneficiary-prepare').classList.add('task-primary');$('beneficiary-authorize').classList.add('task-primary');$('beneficiary-submit').classList.add('task-primary');$('beneficiary-discover').classList.add('task-primary');
choose.append($('giftTotal'),$('giftTotalContext'));
claimReview.append(taskButton('beneficiary-back-releases','Back to releases',()=>{invalidate();flow.show('releases');},{secondary:true}));
choose.append(taskButton('beneficiary-back-account','Back to public account',()=>{invalidate();flow.show('connect');},{secondary:true}));
const backQR=taskButton('beneficiary-back-qr','Back to unsigned claim QR',()=>{stopCamera();if(valid(authorization,prepared)){flow.show('sign');$('beneficiary-qr').hidden=false;}else expire();},{secondary:true});capture.append(backQR);
sign.append(taskButton('beneficiary-show-capture','Jade has signed — scan response',()=>{try{const p=exactClaim();if(!valid(authorization,p)){expire();return;}flow.show('capture');$('beneficiary-qr').hidden=true;startCamera(receiver);}catch(e){status(e.message);}}));
confirmation.append(taskButton('beneficiary-view-remaining','View remaining releases',()=>{if(submission.state!=='CONFIRMED'||refreshedClaim!==signed?.txid){status('Check confirmation and refresh inventory first.');return;}flow.show('releases');}));$('beneficiary-view-remaining').hidden=true;
$('beneficiary-discover').hidden=true;$('beneficiary-discover').disabled=true;$('beneficiary-account-scan').classList.add('task-primary');$('beneficiary-account-stop').hidden=true;$('beneficiary-stop-return').hidden=true;
$('beneficiary-account-file').setAttribute('aria-label','Upload Jade public account PNG image or public frame text');$('beneficiary-recovery-file').setAttribute('aria-label','Import optional public recovery record');$('beneficiary-signed-file').setAttribute('aria-label','Import saved signed claim response');
for(const id of ['beneficiary-account-stop','beneficiary-stop-return','beneficiary-save'])$(id).classList.add('customer-nav-control','secondary');
const status=t=>{$('beneficiary-status').textContent=t;},net=()=>{if(serviceEditing)throw Error('Commit the selected service first');return transactionNetwork({url:committedService,engine:E,applicationOrigin:location.origin});};
function servicePresentation(){try{const url=independentServiceURL($('beneficiary-service').value,location.origin);$('beneficiary-service-status').textContent='Selected service: '+url+'. Address format checked, not chain identity. Finding gifts sends public wallet queries to this selected service.';}catch{$('beneficiary-service-status').textContent='Enter a valid independent HTTPS or loopback HTTP service URL. No credentials or bc1q21 endpoint.';}}
servicePresentation();
function retainReceipt(){
 const value={format:'professional-customer-held-signed-claim-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,prepared:structuredClone(prepared),signed:structuredClone(signed)};
 const previous=document.getElementById('beneficiary-retained-receipt');previous?.remove();
 const save=taskButton('beneficiary-retained-receipt','Save previous signed claim — not current authorization',()=>{const url=URL.createObjectURL(new Blob([JSON.stringify(value)],{type:'application/json'})),a=document.createElement('a');a.href=url;a.download='previous-verified-'+ACTIVE_NETWORK+'-claim.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);},{secondary:true});flow.root.append(save);
}
function invalidate(){$('beneficiary-retry-same')?.setAttribute('hidden','');if(signed&&prepared)retainReceipt();discoveryMonitor?.stop('Context changed');inventoryMonitor?.stop('Context changed');confirmationMonitor?.stop('Context changed');clearTimeout(draftTimer);draftOperation?.cancel();draft=null;$('beneficiary-view-remaining').hidden=true;status('No current claim authorization. Fresh verification is required for this selection.');$('beneficiary-camera-status').textContent='Camera stopped. Refer to the current claim authorization status.';cameras.stop();version++;preparedDigest=null;preparedService=null;pendingReturn=null;prepared=null;signed=null;authorization=null;submission={network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS};clearInterval(animation);worker?.terminate();$('beneficiary-qr').hidden=true;$('beneficiary-review').textContent='';for(const id of ['beneficiary-authorize','beneficiary-scan-return','beneficiary-signed-file','beneficiary-save','beneficiary-submit','beneficiary-refresh'])$(id).disabled=true;}
function accept(a){
 cameras.stop();
 $('beneficiary-camera-status').textContent='Public account capture complete; camera stopped.';
 if(account&&E.accountIdentity(account)===E.accountIdentity(a)){status('Same public account; gifts, prepared claim and authorization retained.');if(flow.root.dataset.currentTask==='connect'&&releases.length&&!serviceEditing)flow.show('releases');return;}
 if(account&&!confirm('Replace the beneficiary account? This invalidates its discovered gifts and claim approvals.')){status('Replacement cancelled; account and claim retained.');return;}
 invalidate();flow.show('connect');account=a;$('beneficiary-discover').hidden=false;$('beneficiary-discover').disabled=false;$('beneficiary-account-scan').classList.remove('task-primary');$('beneficiary-account-scan').classList.add('customer-nav-control','secondary');$('beneficiary-account-scan').textContent='Replace public account';$('beneficiary-account-scan').hidden=false;$('beneficiary-account-stop').hidden=true;releases=[];$('beneficiary-releases').replaceChildren();$('giftScheduleRows').replaceChildren();$('giftTotal').textContent='No verified gifts';$('beneficiary-account-status').textContent='Public account '+a.masterFingerprintHex.toUpperCase()+' · '+a.accountPath;$('giftTotalContext').textContent='Public account imported; fresh gift discovery is required.';status('Public account imported, not a signature or spending authorization. Discovering gifts automatically; no signing or spending authorization.');if(!serviceEditing)discover();
}
const camera=E.publicAccountReceiver({video:$('beneficiary-video'),canvas:$('beneficiary-canvas'),onAccount:accept,onStatus:t=>{if(camera.active)$('beneficiary-camera-status').textContent=t;}});
async function startCamera(receiver){
 $('beneficiary-camera-status').textContent='Opening camera; wallet and prepared claim retained.';
 try{const stop=$(receiver===camera?'beneficiary-account-stop':'beneficiary-stop-return');stop.hidden=false;stop.disabled=false;if(await cameras.start(receiver)){$(receiver===camera?'beneficiary-account-scan':'beneficiary-scan-return').hidden=true;$('beneficiary-camera-status').textContent='Camera active. Stop it when finished; signing authorization is separate.';}}
 catch(e){$('beneficiary-camera-status').textContent='Camera unavailable: '+e.name+' — '+e.message+'. Click Scan again; account and claim retained.';}
}
function stopCamera(){cameras.stop();$('beneficiary-account-scan').hidden=false;$('beneficiary-scan-return').hidden=false;$('beneficiary-account-stop').hidden=true;$('beneficiary-stop-return').hidden=true;$('beneficiary-camera-status').textContent='Camera stopped; account, gifts and prepared claim retained.';}
$('beneficiary-account-scan').onclick=()=>{fileGeneration++;return startCamera(camera);};
$('beneficiary-account-stop').onclick=stopCamera;
$('beneficiary-stop-return').onclick=stopCamera;
$('beneficiary-account-file').onchange=async()=>{const v=version,fileTurn=++fileGeneration;try{const a=await E.accountFromPublicFile($('beneficiary-account-file').files[0]);if(v!==version||fileTurn!==fileGeneration||departed)return;accept(a);}catch(e){if(v!==version||fileTurn!==fileGeneration||departed)return;status(e.message+'; existing account and claim retained.');}};
const useService=taskButton('beneficiary-use-service','Use this service',()=>{try{const url=independentServiceURL($('beneficiary-service').value,location.origin);if(url!==committedService){invalidate();releases=[];$('beneficiary-releases').replaceChildren();}committedService=url;serviceEditing=false;servicePresentation();if(account)discover();}catch(e){status(e.message);}});$('beneficiary-service-status').after(useService);
$('beneficiary-service').oninput=()=>{serviceEditing=true;servicePresentation();invalidate();flow.show('connect');releases=[];$('beneficiary-releases').replaceChildren();$('giftTotal').textContent='Previous observations are not current';status('Service edit paused checks. Select Use this service to commit the provider.');};
function render(rows,{show=true}={}){if(show)flow.show('releases');inventorySnapshot++;releases=rows;$('giftScheduleRows').replaceChildren();rows.forEach((r,i)=>{const tr=document.createElement('tr');for(const value of [i+1,r.date,r.valueSats+' sats',!r.unspent?'SPENT':r.mature?'RELEASE MATURE':'NOT YET MATURE']){const td=document.createElement('td');td.textContent=String(value);tr.append(td);}$('giftScheduleRows').append(tr);});$('scheduleProvenance').textContent='Fresh independent '+customerNetwork.label+' observations; eligibility is rechecked before signing.';const host=$('beneficiary-releases');host.replaceChildren();const groups=new Map();for(const r of rows){if(groups.has(r.txid))continue;const group=document.createElement('section');group.className='gift-overview';group.dataset.gift=r.txid;const title=document.createElement('h3');title.textContent='Gift '+r.txid.slice(0,12);const reference=document.createElement('p');reference.className='gift-reference';reference.textContent='Transaction '+r.txid;const balance=document.createElement('p');balance.textContent='Remaining: '+rows.filter(x=>x.txid===r.txid&&x.unspent).reduce((n,x)=>n+x.valueSats,0).toLocaleString('en-US')+' sats';const wrap=document.createElement('div');wrap.className='gift-table-scroll';const table=document.createElement('table'),head=document.createElement('thead'),header=document.createElement('tr');for(const text of ['Select release','BTC','Status']){const th=document.createElement('th');th.scope='col';th.textContent=text;header.append(th);}head.append(header);const body=document.createElement('tbody');table.append(head,body);wrap.append(table);group.append(title,reference,balance,wrap);host.append(group);groups.set(r.txid,body);}rows.forEach(r=>{const label=document.createElement('label'),c=document.createElement('input');c.type='checkbox';c.value=r.id;c.disabled=!r.unspent||!r.mature;c.onchange=()=>{invalidate();schedulePreparation();const first=[...host.querySelectorAll('input:checked')].map(x=>releases.find(v=>v.id===x.value))[0];for(const x of host.querySelectorAll('input')){const v=releases.find(v=>v.id===x.value);x.disabled=!v.unspent||!v.mature||!!first&&v.txid!==first.txid;}};c.setAttribute('aria-label',r.date+' · '+r.valueSats+' sats · gift '+r.txid);label.append(c,document.createTextNode(r.date));const tr=document.createElement('tr'),select=document.createElement('td'),amount=document.createElement('td'),state=document.createElement('td');select.append(label);amount.textContent=(r.valueSats/1e8).toFixed(8);state.textContent=!r.unspent?'SPENT':r.mature?'Available':'Time-locked';tr.append(select,amount,state);groups.get(r.txid).append(tr);});$('giftTotal').textContent=rows.filter(r=>r.unspent).reduce((n,r)=>n+r.valueSats,0)+' sats';$('giftTotalContext').textContent='Combined outstanding balance across all discovered gifts. Select only available releases from one gift; eligibility is rechecked before signing.';status(rows.length+' release outputs verified.');}
function installClaimAll(){
 for(const old of choose.querySelectorAll('[data-claim-all]'))old.remove();
 const snapshot=releases,epoch=inventorySnapshot;
 for(const txid of new Set(snapshot.filter(r=>r.unspent&&r.mature).map(r=>r.txid))){
  const ids=claimAllSnapshot(snapshot,txid),amount=snapshot.filter(r=>ids.includes(r.id)).reduce((n,r)=>n+r.valueSats,0);
  const button=taskButton('claim-all-'+txid,'Claim all available releases from this gift — '+ids.length+' releases · '+amount+' sats',()=>{
   if(snapshot!==releases||epoch!==inventorySnapshot){status('Inventory changed; review the current available releases.');return;}
   invalidate();for(const input of $('beneficiary-releases').querySelectorAll('input')){const r=releases.find(r=>r.id===input.value);input.checked=ids.includes(input.value);input.disabled=!r.unspent||!r.mature||r.txid!==txid;}schedulePreparation();
  },{secondary:true});button.dataset.claimAll=txid;const group=[...$('beneficiary-releases').querySelectorAll('.gift-overview')].find(e=>e.dataset.gift===txid);if(!group)throw Error('Gift overview changed');group.append(button);
 }
}
function publicNetwork(op){return transactionNetwork({url:committedService,engine:E,applicationOrigin:location.origin,fetcher:op.fetch});}
function context(v,a,url){return !departed&&!serviceEditing&&v===version&&a===account&&url===committedService;}
function monitorError(e){$('giftTotalContext').textContent='Previous observations; current availability check unavailable. Fresh evidence is required before signing.';status('Automatic check unavailable: '+e.message+'. Use Retry; no signing or broadcast permission granted.');$('beneficiary-discover').hidden=false;}
function startInventory(initialHash=null){
 inventoryMonitor?.stop('Replaced');const v=version,a=account,url=committedService;let tipHash=initialHash;
 inventoryMonitor=boundedMonitor({current:()=>context(v,a,url)&&(!prepared||(signed&&submission.state==='CONFIRMED'&&refreshedClaim===signed.txid))&&!selectedRows().length,interval:30000,
 run:async op=>{const network=publicNetwork(op),tip=await network.tip();op.check();let changed=tip.hash!==tipHash;if(!changed){for(const txid of new Set(releases.map(r=>r.txid))){const spends=JSON.parse(await network.request('/tx/'+txid+'/outspends'));op.check();if(releases.filter(r=>r.txid===txid).some(r=>r.unspent===validateOutspend(spends,r.vout)))changed=true;}}if(changed){const snapshot=releases,rows=await verifyBeneficiaryReleases({releases:snapshot,account:a,network,engine:E});op.check();if(snapshot!==releases)throw Error('Inventory changed');render(rows,{show:false});installClaimAll();tipHash=tip.hash;}return false;},onError:monitorError,onStop:r=>{if(r.includes('budget'))status(r);}});
}
choose.append(taskButton('beneficiary-retry-inventory','Retry availability checks',()=>{if((prepared&&!(signed&&submission.state==='CONFIRMED'&&refreshedClaim===signed.txid))||selectedRows().length){status('Current exact selection or receipt retained. Signing performs fresh checks; clear the selection before resuming inventory monitoring.');return;}startInventory();},{secondary:true}));
function selectedRows(){return [...$('beneficiary-releases').querySelectorAll('input:checked')].map(c=>releases.find(r=>r.id===c.value));}
function schedulePreparation(){
 clearTimeout(draftTimer);if(!selectedRows().length)return;const v=version;draftTimer=setTimeout(()=>{if(v===version)void prepareSelection().catch(e=>{if(v===version)status(e.message);});},300);
}
function prepareSelection(){
 if(draft&&Date.now()-draft.started<60000)return draft;draftOperation?.cancel();draft=null;if(serviceEditing||departed)return Promise.reject(Error('Commit the selected service first'));
 const selected=selectedRows();if(!selected.length)return Promise.reject(Error('Select a release'));
 const v=version,a=account,url=committedService,selection=selected.map(r=>r.id).join('|');
 draftOperation=readOperation({current:()=>context(v,a,url)&&selectedRows().map(r=>r.id).join('|')===selection});const op=draftOperation;
 const promise=(async()=>{try{let feeStatus;const p=await prepareBeneficiaryClaim({releases:selected,account:a,network:publicNetwork(op),engine:E,onFee:d=>{feeStatus=d.status;}});op.check();return {p,feeStatus,v,url};}finally{op.cancel();}})();promise.started=Date.now();draft=promise;promise.catch(()=>{if(draft===promise)draft=null;});return promise;
}
async function task(fn){if(busy)return;busy=true;const v=version;try{await fn(()=>{if(v!==version)throw Error('Wallet, service or selection changed');});}catch(e){if(v===version)status(e.message);}finally{busy=false;}}
function discover(){
 if(serviceEditing||!account||departed||prepared||signed)return;if(discoveryMonitor&&!discoveryMonitor.stopped)return;
 invalidate();flow.show('connect');$('beneficiary-discover').hidden=true;const v=version,a=account,url=committedService;let complete=false;
 discoveryMonitor=boundedMonitor({current:()=>context(v,a,url),duration:300000,timeoutMs:300000,
 run:async op=>{let coverage;const rows=await discoverBeneficiary({account:a,network:publicNetwork(op),engine:E,onCoverage:c=>coverage=c,onProgress:t=>{op.check();status(t);},match:data=>matchInWorker(data,{signal:op.signal})});op.check();render(rows);installClaimAll();status(rows.length+' confirmed release outputs verified. Unconfirmed discovery transactions are excluded until confirmation'+(coverage?.pendingTransactions?' ('+coverage.pendingTransactions+' observed)':'')+'.');complete=true;return true;},onError:monitorError,onStop:r=>{if(complete)startInventory();else if(r.includes('budget')||r.includes('paused'))status(r+'; inventory is incomplete, not zero gifts.');}});
}
$('beneficiary-discover').textContent='Retry gift discovery';$('beneficiary-discover').onclick=discover;
$('beneficiary-recovery-file').onchange=()=>{invalidate();task(async check=>{if(!account)throw Error('Connect beneficiary account first');const f=$('beneficiary-recovery-file').files[0];if(!f||f.size>2000000)throw Error('Invalid recovery file');const input=JSON.parse(await f.text()),m=input.body?.manifest??input;E.validateRecovery(m,m.digest);const rows=m.releases.map(r=>({...r,txid:m.creatorTxid,rawTransactionHex:m.creatorRawHex,id:m.creatorTxid+':'+r.vout}));const verified=await verifyBeneficiaryReleases({releases:rows,account,network:net(),engine:E});check();render(verified);installClaimAll();startInventory();});};
$('beneficiary-prepare').onclick=()=>task(async()=>{if(prepared||signed)throw Error('Exact claim is frozen. Return to releases to explicitly change the selection.');clearTimeout(draftTimer);const {p,feeStatus,v:revision,url}=await prepareSelection();if(!context(revision,account,url))throw Error('Selection changed');const service={url};prepared=p;inventoryMonitor?.stop('Exact claim frozen for review');$('beneficiary-scan-return').hidden=false;claimReview.append($('beneficiary-review'),$('beneficiary-authorize'));$('beneficiary-authorize').hidden=false;preparedService=service.url;preparedDigest=E.digest(p);$('beneficiary-scan-return').disabled=false;$('beneficiary-signed-file').disabled=false;$('beneficiary-review').textContent='Claim '+p.principalSats+' sats → '+p.payoutSats+' sats; mining '+p.feeSats+' sats; destination '+E.address(E.deriveRecoveryPublicKeys(account,1).destination)+'; locktime '+Math.max(...p.releases.map(r=>r.locktime))+'. Exact prepared fee at '+p.rate+' sat/vB; '+(feeStatus==='fresh'?'fresh independent rate estimate.':'explicit Regtest fallback; no live estimate.')+' CLAIM PREPARED — NOT SIGNED.';$('beneficiary-authorize').disabled=false;flow.show('review');});
function exactClaim(){if(serviceEditing||departed||!prepared||net().url!==preparedService||E.digest(prepared)!==preparedDigest)throw Error('Prepared claim changed; fresh review required');return prepared;}
async function freshClaim(p,v){
 const fresh=await prepareBeneficiaryClaim({releases:p.releases,account,network:net(),engine:E,reviewedRate:p.rate});
 if(v!==version||p!==prepared||net().url!==preparedService||E.digest(p)!==preparedDigest||E.canonical(fresh)!==E.canonical(p))throw Error('Claim, recipient, funding or fee context changed; renewal refused');
}
function valid(a,p){return !!a&&!a.used&&Date.now()<a.expires&&a.digest===E.digest(p)&&a.version===version;}
function expire(){
 $('beneficiary-authorize').hidden=false;flow.root.append($('beneficiary-authorize'));
 clearInterval(animation);$('beneficiary-qr').hidden=true;$('beneficiary-authorize').disabled=!prepared||!!signed;
 $('beneficiary-authorize').textContent='Renew authorization — SAME claim';
 $('beneficiary-camera-status').textContent=pendingReturn?'Signed response retained, not accepted; renew the SAME claim.':'Camera state is separate from expired signing authorization.';
 status('Signing authorization expired. Camera and exact claim retained. Explicitly renew the SAME claim after fresh checks; no new signature is needed for that same transaction.');
}
$('beneficiary-authorize').onclick=()=>task(async()=>{
 const p=exactClaim(),v=version;if(signed)throw Error('Claim already signed');
 if(!confirm('Authorize or renew signing of this SAME reviewed '+customerNetwork.label+' claim? Fresh identity, funding and maturity checks are required.'))return;
 authorization=null;clearInterval(animation);await freshClaim(p,v);const q=await E.psbtQr(p.unsignedPsbtBase64);if(v!==version||p!==prepared)throw Error('Claim changed');
 authorization={digest:preparedDigest,version:v,expires:Date.now()+300000,used:false};let i=0;
 const tick=()=>{if(!valid(authorization,p)){expire();return;}$('beneficiary-qr').src=q.images[i++%q.images.length];};tick();animation=setInterval(tick,280);
 $('beneficiary-qr').hidden=false;$('beneficiary-scan-return').disabled=false;$('beneficiary-signed-file').disabled=false;$('beneficiary-authorize').disabled=false;$('beneficiary-authorize').textContent='Renew authorization — SAME claim';
 $('beneficiary-authorize').hidden=true;flow.show(pendingReturn?'capture':'sign');$('beneficiary-camera-status').textContent=pendingReturn?'Signed response retained; rechecking the SAME claim.':'Use Jade to scan the unsigned claim QR. After Jade signs, use the computer camera to capture its response.';status('SIGNING AUTHORIZED for five minutes. Camera has no timeout. Exact prepared claim unchanged.');
 if(pendingReturn){const saved=pendingReturn;setTimeout(()=>returned(saved),0);}
});
async function returned(payload){await task(async()=>{
 const p=exactClaim(),a=authorization,v=version;if(signed||a?.used)throw Error('Claim already signed; duplicate return rejected');
 const base64=E.signedPayload(payload),final=E.finalizeRecoveredClaim(p,base64);
 // Quarantine only an exact, cryptographically verified response in session RAM.
 // It does not become an accepted signing receipt without fresh explicit consent.
 pendingReturn=new Uint8Array(payload);
 if(!valid(a,p)){expire();$('beneficiary-camera-status').textContent='Signed response captured and retained; awaiting explicit same-claim renewal.';status('Exact signed response captured and retained, NOT accepted. Renew authorization for the SAME claim to verify and accept it.');return;}
 await freshClaim(p,v);if(a!==authorization||!valid(a,p)){expire();return;}
 a.used=true;pendingReturn=null;signed={...final,signedPsbtBase64:base64};clearInterval(animation);$('beneficiary-qr').hidden=true;cameras.stop();
 for(const id of ['beneficiary-submit','beneficiary-save','beneficiary-refresh'])$(id).disabled=false;
 $('beneficiary-authorize').disabled=true;$('beneficiary-signed-file').disabled=true;$('beneficiary-scan-return').disabled=true;$('beneficiary-review').textContent='Claim '+p.principalSats+' sats → '+p.payoutSats+' sats; mining '+p.feeSats+' sats. SIGNED — NOT BROADCAST. Exact transaction and signatures verified.';$('beneficiary-camera-status').textContent='Signed response verified; camera stopped.';status('CLAIM SIGNED — NOT BROADCAST. '+signed.txid);sendView.prepend($('beneficiary-review'));flow.show('send');
});if(!signed&&!pendingReturn)$('beneficiary-camera-status').textContent=receiver.active?'Signed response not accepted; camera remains active. See the current claim status.':'Capture inactive; no signed response accepted. See the current claim status.';}
const receiver=E.createJadeSignedCameraReceiver({video:$('beneficiary-signed-video'),canvas:$('beneficiary-signed-canvas'),onStatus:t=>{if(!signed&&!pendingReturn&&receiver.active)$('beneficiary-camera-status').textContent=t;},onSignedPsbt:returned});
$('beneficiary-scan-return').onclick=()=>{try{exactClaim();if(signed)throw Error('Claim already signed');startCamera(receiver);}catch(e){status(e.message);}};
$('beneficiary-signed-file').onchange=async()=>{const f=$('beneficiary-signed-file').files[0];if(!f||f.size>500000)return status('Invalid signed return');await returned(new Uint8Array(await f.arrayBuffer()));};
const retryClaim=document.createElement('button');retryClaim.id='beneficiary-retry-same';retryClaim.textContent='Review retry of this same signed claim';retryClaim.hidden=true;confirmation.append(retryClaim);
function renderSubmission(result){
 const text=submissionDescription(submission,result.state)+(result.state==='NOT OBSERVED'&&submission.error?' · '+submission.error:'');
 $('beneficiary-review').textContent='Verified claim '+signed.txid+' · '+text+'; payout '+prepared.payoutSats+' sats; mining '+prepared.feeSats+' sats.';
 retryClaim.hidden=!submission.attempted||['CONFIRMED','MEMPOOL OBSERVED'].includes(result.state);status(text+' · '+signed.txid);
}
async function sendClaim(check,retry=false){
 const p=exactClaim(),receipt=signed,selectedAccount=account,serviceURL=net().url;
 if(!receipt)return;
 if(!retry&&!confirm('Send this exact verified claim to the selected '+customerNetwork.label+' service?'))return;
 const current=()=>{check();if(p!==prepared||receipt!==signed||selectedAccount!==account||serviceURL!==net().url)throw Error('Claim context changed');};
 const service=transactionNetwork({url:serviceURL,engine:E,applicationOrigin:location.origin,fetcher:(...args)=>{current();return fetch(...args);}});
 current();status('Broadcast operation in progress — checking this exact signed claim; acceptance not established.');$('beneficiary-submit').disabled=true;retryClaim.disabled=true;confirmationMonitor?.stop('Explicit submission operation');const exact=E.finalizeRecoveredClaim(p,receipt.signedPsbtBase64);if(exact.txid!==receipt.txid||exact.rawTransactionHex!==receipt.rawTransactionHex)throw Error('Signed claim bytes changed');
 const revalidate=async()=>{current();const fresh=await prepareBeneficiaryClaim({releases:p.releases,account:selectedAccount,network:service,engine:E,reviewedRate:p.rate});current();if(E.canonical(fresh)!==E.canonical(p))throw Error('Claim context changed');return fresh;};
 try{
  const options={raw:receipt.rawTransactionHex,state:submission,revalidate,authorizeRetry:()=>{current();const approved=confirm('Retry ONLY this exact signed claim '+receipt.txid+' through the same selected service? No output or fee will change.');current();return approved;}};
  const result=await(retry?service.retry(options):service.submit(options));current();renderSubmission(result);confirmation.prepend($('beneficiary-review'));flow.show('confirmation');$('beneficiary-view-remaining').hidden=result.state!=='CONFIRMED'||refreshedClaim!==signed?.txid;startConfirmation();
 }catch(e){current();
  if(!submission.attempted){flow.show('send');$('beneficiary-submit').disabled=false;status('SIGNED — NOT BROADCAST. Pre-submission verification failed: '+e.message);}
  else{confirmation.prepend($('beneficiary-review'));flow.show('confirmation');retryClaim.hidden=['CONFIRMED','MEMPOOL OBSERVED'].includes(submission.state);status(submissionDescription(submission,'Observation unavailable')+' · '+e.message);}
 }finally{retryClaim.disabled=false;if(submission.attempted)startConfirmation();}
}
$('beneficiary-submit').onclick=()=>task(check=>sendClaim(check));
retryClaim.onclick=()=>task(check=>sendClaim(check,true));

$('beneficiary-refresh').onclick=()=>task(async check=>{
 if(confirmationMonitor&&!confirmationMonitor.stopped){await confirmationMonitor.checkNow();return;}
 const p=exactClaim(),receipt=signed;if(!receipt)throw Error('No verified signed claim');const r=await net().observe(receipt.rawTransactionHex);check();if(p!==prepared||receipt!==signed)throw Error('Claim context changed');
 $('beneficiary-review').textContent='Verified claim '+r.txid+' · '+r.state+' · '+(r.confirmations??0)+' confirmations; payout '+p.payoutSats+' sats; mining '+p.feeSats+' sats.';Object.assign(submission,r);$('beneficiary-view-remaining').hidden=r.state!=='CONFIRMED'||refreshedClaim!==signed?.txid;renderSubmission(r);status(submissionDescription(submission,r.state)+' · '+(r.confirmations??0)+' confirmations · '+r.txid+(r.state==='CONFIRMED'?'. Remaining releases refresh automatically.':''));if(r.state==='CONFIRMED'){await refreshRemaining();startInventory(r.tip.hash);}
});
async function refreshRemaining(op=null){
 if(!signed||submission.state!=='CONFIRMED'||refreshedClaim===signed.txid)return;
 const receipt=signed,v=version,a=account,url=committedService,snapshot=releases,own=!op;
 op??=readOperation({current:()=>context(v,a,url)&&signed===receipt});
 try{const rows=await verifyBeneficiaryReleases({releases:snapshot,account:a,network:publicNetwork(op),engine:E});op.check();if(signed!==receipt||snapshot!==releases)throw Error('Claim inventory changed');render(rows,{show:false});installClaimAll();refreshedClaim=receipt.txid;$('beneficiary-view-remaining').hidden=false;status('CONFIRMED. Remaining gift inventory refreshed; signed receipt retained.');}finally{if(own)op.cancel();}
}
function startConfirmation(){
 if(!signed||!submission.attempted||serviceEditing)return;confirmation.prepend($('beneficiary-review'));flow.show('confirmation');if(confirmationMonitor&&!confirmationMonitor.stopped)return;
 const receipt=signed,p=prepared,v=version,a=account,url=committedService;
 confirmationMonitor=boundedMonitor({current:()=>context(v,a,url)&&signed===receipt&&prepared===p,interval:i=>i<8?15000:30000,
 run:async op=>{const result=await publicNetwork(op).observe(receipt.rawTransactionHex);op.check();Object.assign(submission,result);$('beneficiary-review').textContent='Verified claim '+receipt.txid+' · '+result.state+' · '+(result.confirmations||0)+' confirmations; payout '+p.payoutSats+' sats; mining '+p.feeSats+' sats.';renderSubmission(result);if(result.state==='CONFIRMED'){await refreshRemaining(op);startInventory(result.tip.hash);return true;}return false;},onError:e=>{if(submission.state==='CONFIRMED'&&refreshedClaim!==signed?.txid)$('beneficiary-view-remaining').hidden=true;$('giftTotalContext').textContent='Current inventory unavailable; previous observations are not a fresh verification.';status(submissionDescription(submission,'Current confirmation/inventory unavailable')+': '+e.message+'. Receipt retained; do not resend. Use Refresh claim confirmation to retry.');},onStop:r=>{if(r.includes('budget'))status(r+'; receipt retained, do not resend.');}});
}
$('beneficiary-save').onclick=()=>{const blob=new Blob([JSON.stringify({format:'professional-customer-held-signed-claim-v1',network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,prepared,signed})],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='verified-'+ACTIVE_NETWORK+'-claim.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
window.addEventListener('pagehide',()=>{departed=true;discoveryMonitor?.stop('Page closed');inventoryMonitor?.stop('Page closed');confirmationMonitor?.stop('Page closed');draftOperation?.cancel();clearTimeout(draftTimer);version++;authorization=null;pendingReturn=null;cameras.stop();worker?.terminate();clearInterval(animation);account=null;prepared=null;signed=null;});
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
