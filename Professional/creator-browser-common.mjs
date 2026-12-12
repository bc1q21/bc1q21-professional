import {ACTIVE_NETWORK,PRIVATE_MAINNET_BETA} from './network-profiles.mjs';
export const customerNetwork=Object.freeze({regtest:ACTIVE_NETWORK==='regtest',enabled:PRIVATE_MAINNET_BETA.enabled,label:ACTIVE_NETWORK==='regtest'?'Regtest':'Mainnet',service:ACTIVE_NETWORK==='regtest'?'http://127.0.0.1:18762':PRIVATE_MAINNET_BETA.preferredService});
export function bitcoinAmount(sats){if(!Number.isSafeInteger(sats)||sats<0||sats>2100000000000000)throw Error('Invalid Bitcoin amount');return Math.floor(sats/100000000)+'.'+String(sats%100000000).padStart(8,'0');}
export function renderNetworkPresentation(){
 const notice=customerNetwork.regtest?'bc1q21 Professional · Private test environment — simulated Bitcoin only; no real Bitcoin':('bc1q21 Professional · Private Bitcoin Mainnet beta — real Bitcoin'+(customerNetwork.enabled?'':' — transactions disabled'));
 for(const e of document.querySelectorAll('.professional-preview-banner,.preview-banner'))e.textContent=notice;
 const tag=document.querySelector('main>header .tag');if(tag)tag.textContent=customerNetwork.regtest?'PROFESSIONAL · REGTEST':'PROFESSIONAL · PRIVATE BITCOIN BETA';
 const privacy=document.getElementById('practice-privacy-notice');if(privacy)privacy.textContent=(customerNetwork.regtest?'Private Regtest preview — use disposable test Bitcoin only. ':'Private Mainnet beta — real Bitcoin is involved. ')+
 'Enter only information you are authorized to use. Optional professional details remain in this open browser session and are not uploaded by this application. Downloaded or printed gift materials may contain them. Public addresses and transactions are sent to the selected Bitcoin service as explained in later steps. Never enter recovery words or private keys.';
}
export const engine=()=>globalThis.bc1q21CreatorEngine;
export const plan=()=>{const p=JSON.parse(creatorMemory.getItem('bc1q21-professional-approved-plan-preview')||'null');if(!p||p.status!=='UNFUNDED_PREVIEW_NOT_SIGNABLE'||p.signingAuthorized!==false||p.broadcastAuthorized!==false||p.fundingAuthorized!==false)throw Error('Review and approve the gift schedule first');return p;};
export function guard(){const revision=creatorSession.revision,snapshot=engine().canonical(plan());return ()=>{if(revision!==creatorSession.revision||snapshot!==engine().canonical(plan()))throw Error('Plan or wallet context changed; review again');};}
export function rows(id,releases){const body=document.getElementById(id);if(!body)return;body.replaceChildren();releases.forEach((r,i)=>{const tr=document.createElement('tr');for(const text of [i+1,r.date,r.amountSats??r.valueSats]){const td=document.createElement('td');td.textContent=String(text);tr.append(td);}body.append(tr);});}
export function brand(){try{const p=JSON.parse(creatorMemory.getItem('bc1q21-professional-profile-draft')||'null');if(!p?.business)return;for(const e of document.querySelectorAll('.practice-identity')){e.textContent=p.business;e.hidden=false;for(const key of ['contact','address','email','phone'])if(typeof p[key]==='string'&&p[key].trim()){e.append(document.createElement('br'),document.createTextNode(p[key]));}}const h=document.querySelector('main>header'),img=h?.querySelector('img');if(img){if(typeof p.logoData==='string'&&p.logoData.length<400000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(p.logoData)){img.src=p.logoData;img.alt=p.business;img.hidden=false;}else img.hidden=true;} }catch{}}
export function download(name,value){const blob=new Blob([JSON.stringify(value,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export function clearPrepared(){const w=creatorSession.workflow;delete w.prepared;delete w.acknowledgement;delete w.signing;delete w.verified;}

// Presentation only. A task name/DOM visibility never constitutes authorization.
export function taskViews(anchor){
 renderNetworkPresentation();document.body.classList.add('customer-task-page');
 const root=document.createElement('div');root.className='customer-task-flow';root.id='customer-tasks';anchor.after(root);const notice=document.createElement('p');notice.className='customer-network-notice';notice.setAttribute('role','note');notice.textContent=customerNetwork.regtest?'Regtest only — use disposable test Bitcoin, never real funds.':(customerNetwork.enabled?'Private Bitcoin beta — real Bitcoin. Review every amount, destination and fee before authorizing signing or broadcast.':'Private Bitcoin beta — real Bitcoin. Mainnet transactions remain disabled pending explicit owner authorization.');root.append(notice);
 const views=new Map();let current=null;
 function add(name,title,instruction,nodes=[]){
  const view=document.createElement('section');view.className='customer-task';view.dataset.task=name;view.hidden=true;
  const heading=document.createElement('h2');heading.textContent=title;heading.tabIndex=-1;view.append(heading);
  if(instruction){const p=document.createElement('p');p.textContent=instruction;view.append(p);}
  for(const node of nodes)if(node)view.append(node);
  root.append(view);views.set(name,view);return view;
 }
 function show(name,{focus=true}={}){if(!views.has(name))throw Error('Unknown customer task');
  // Group only existing navigation controls, preserving their IDs/handlers/guards.
  const view=views.get(name),buttons=[...view.querySelectorAll('button.customer-back,button.customer-forward')];
  if(buttons.length){let nav=view.querySelector('.customer-task-navigation');if(!nav){nav=document.createElement('div');nav.className='wizard-actions customer-task-navigation';}for(const b of buttons)nav.append(b);view.append(nav);}
 for(const [key,node]of views)node.hidden=key!==name;current=name;root.dataset.currentTask=name;if(focus)views.get(name).querySelector('h2').focus();}
 return {root,add,show,get current(){return current;},get:name=>views.get(name)};
}
export function taskButton(id,text,handler,{secondary=false}={}){const b=document.createElement('button');b.type='button';b.id=id;b.textContent=text;b.className=secondary?'customer-nav-control secondary':'customer-nav-control task-primary';if(/^Back\b/.test(text))b.classList.add('customer-back');if(/^Continue\b/.test(text))b.classList.add('customer-forward');b.onclick=handler;return b;}
export function optionalControls(title,nodes){const d=document.createElement('details');d.className='task-options';const s=document.createElement('summary');s.textContent=title;d.append(s);for(const node of nodes)if(node)d.append(node);return d;}

export function creatorOutputReference(request,E){
 const reference=document.createElement('div');reference.id='creator-output-reference';reference.className='creator-output-reference';const title=document.createElement('h3');title.textContent='Compare these outputs on Jade, in this order';reference.append(title);
 const table=document.createElement('table'),head=document.createElement('tr');for(const label of ['Output','Purpose / release date','BTC (sats)','Destination']){const th=document.createElement('th');th.textContent=label;head.append(th);}const thead=document.createElement('thead');thead.append(head);table.append(thead);const tbody=document.createElement('tbody');
 const outputs=[...request.intent.gifts.map(g=>({...g,purpose:'Gift · '+g.date})),{...request.intent.serviceFee,purpose:'bc1q21 service fee'},...(request.intent.discovery?[{...request.intent.discovery,purpose:'Beneficiary discovery output'}]:[]),...(request.intent.change?[{...request.intent.change,purpose:'Gift wallet change'}]:[])];
 outputs.forEach((o,i)=>{const tr=document.createElement('tr');for(const value of [i+1,o.purpose,(o.valueSats/1e8).toFixed(8)+' ('+o.valueSats+' sats)',E.scriptAddress(o.scriptPubKeyHex)]){const td=document.createElement('td');td.textContent=String(value);tr.append(td);}tbody.append(tr);});table.append(tbody);reference.append(table);const mining=document.createElement('p');mining.textContent='Mining fee: '+request.feeSats+' sats. '+(request.changeSats===0?'No change output. ':'')+'Read each address and amount as Jade shows that output; do not wait until its final approval screen.';reference.append(mining);return reference;
}

// Visible before public camera/file controls; no additional customer acknowledgement.
export function walletSecurityNotice(){
 const section=document.createElement('aside');section.className='wallet-security-notice';section.setAttribute('role','note');section.setAttribute('aria-label','Important security notice');
 const title=document.createElement('strong');title.textContent='⚠ IMPORTANT SECURITY NOTICE';const instruction=document.createElement('p');instruction.append('On your Jade Plus, select ',Object.assign(document.createElement('b'),{textContent:'Export Xpub'}),' to display your public wallet QR code.');
 const warning=document.createElement('p');warning.textContent='Never scan or upload your recovery words, Export Backup, SeedQR or CompactSeedQR using your computer.';const offline=document.createElement('p');offline.textContent='Your recovery words and private keys must remain offline. Scanning the wrong QR can expose private recovery information before this website can reject it.';section.append(title,instruction,warning,offline);return section;
}

export function reportPrivateQrExposure(){let alert=document.getElementById('private-qr-exposure');if(!alert){alert=document.createElement('aside');alert.id='private-qr-exposure';alert.className='wallet-security-notice';alert.setAttribute('role','alert');document.getElementById('customer-tasks').prepend(alert);}alert.textContent=engine().privateQrWarning;}

// The signing click alone creates this finite, exact-transaction grant. Checking
// it cannot mint, renew or reset authority, and a signed file alone is insufficient.
export function creatorSendConsentValid(grant,{request,registration,provider,revision,raw,now=Date.now()},E){
 return !!grant&&grant.format==='creator-exact-sign-and-send-v1'&&grant.used===false&&
  Number.isSafeInteger(grant.expiresAt)&&now<grant.expiresAt&&grant.revision===revision&&
  grant.digest===request.requestDigest&&grant.network===request.network&&grant.genesis===request.genesis&&
  grant.provider===provider&&grant.requestSnapshot===E.canonical(request)&&
  grant.walletSnapshot===E.canonical(registration)&&grant.raw===raw;
}
// Historical presentation is never fresh spending authority. Explicit contrary
// evidence takes precedence over a prior success; transport failures alone do not.
export function creatorCompletionPresentation(observation){
 if(!observation||(observation.state==='NOT OBSERVED'&&observation.missingCount>0)||observation.conflict||observation.confirmationChanged||observation.issue?.material)return null;
 if(observation.currentAvailable&&['CONFIRMED','MEMPOOL OBSERVED'].includes(observation.state))return observation.state;
 return ['CONFIRMED','MEMPOOL OBSERVED'].includes(observation.lastVerified?.state)?observation.lastVerified.state:null;
}
