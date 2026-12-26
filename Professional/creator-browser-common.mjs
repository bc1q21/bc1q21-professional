import {ACTIVE_NETWORK,PRIVATE_MAINNET_BETA} from './network-profiles.mjs';
export const customerNetwork=Object.freeze({regtest:ACTIVE_NETWORK==='regtest',enabled:PRIVATE_MAINNET_BETA.enabled,label:ACTIVE_NETWORK==='regtest'?'Regtest':'Mainnet',service:ACTIVE_NETWORK==='regtest'?'http://127.0.0.1:18762':PRIVATE_MAINNET_BETA.preferredService});
export function bitcoinAmount(sats){if(!Number.isSafeInteger(sats)||sats<0||sats>2100000000000000)throw Error('Invalid Bitcoin amount');return Math.floor(sats/100000000)+'.'+String(sats%100000000).padStart(8,'0');}
export function renderNetworkPresentation(){
 const notice=customerNetwork.regtest?'bc1q21 Professional · Private test environment — simulated Bitcoin only; no real Bitcoin':('bc1q21 Professional · Bitcoin Mainnet — real Bitcoin'+(customerNetwork.enabled?'':' — transactions disabled'));
 for(const e of document.querySelectorAll('.professional-preview-banner,.preview-banner'))e.textContent=notice;
 const tag=document.querySelector('main>header .tag');if(tag)tag.textContent=customerNetwork.regtest?'PROFESSIONAL · REGTEST':'PROFESSIONAL · BITCOIN MAINNET';
 const privacy=document.getElementById('practice-privacy-notice');if(privacy)privacy.textContent=(customerNetwork.regtest?'Private Regtest preview — use disposable test Bitcoin only. ':'Bitcoin Mainnet — real Bitcoin is involved. ')+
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
 const root=document.createElement('div');root.className='customer-task-flow';root.id='customer-tasks';anchor.after(root);const notice=document.createElement('p');notice.className='customer-network-notice';notice.setAttribute('role','note');notice.textContent=customerNetwork.regtest?'Regtest only — use disposable test Bitcoin, never real funds.':(customerNetwork.enabled?'Bitcoin Mainnet — real Bitcoin. Review every amount, destination and fee before authorizing signing or broadcast.':'Bitcoin Mainnet — real Bitcoin. Mainnet transactions remain disabled pending explicit owner authorization.');root.append(notice);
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
 if(!observation||observation.conflict||observation.confirmationChanged||observation.issue?.material)return null;
 if(observation.currentAvailable&&['CONFIRMED','MEMPOOL OBSERVED'].includes(observation.state))return observation.state;
 return ['CONFIRMED','MEMPOOL OBSERVED'].includes(observation.lastVerified?.state)?observation.lastVerified.state:null;
}

// Render the existing reviewed, secret-free gift card into a real PDF entirely
// in the current document. Do not depend on iframe printing, third-party
// services, fonts, or PDF libraries. Raster pages preserve arbitrary Unicode
// and uploaded logos; the public access link is a native PDF URI annotation.
export function giftCardPDF(paper, accessURL, createCanvas=()=>document.createElement('canvas')){
 const url=new URL(accessURL);
 if(url.origin!=='https://professional.bc1q21.com'||url.pathname!=='/recipient-gift-specific-prototype.html'||url.search||!new URLSearchParams(url.hash.slice(1)).has('gift'))throw Error('Invalid gift card access link');
 const W=595.28,H=841.89,M=28,B=H-28,S=3,ink='#172c43',accent='#375b6e';
 const pages=[];let canvas,ctx,y,links;
 const text=(node)=>node.textContent.trim();
 function newPage(){
  if(canvas)seal();
  canvas=createCanvas();canvas.width=Math.round(W*S);canvas.height=Math.round(H*S);
  ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Gift card drawing unavailable');
  ctx.scale(canvas.width/W,canvas.height/H);ctx.fillStyle='#fff';ctx.fillRect(0,0,W,H);ctx.textBaseline='top';y=M;links=[];
 }
 function seal(){
  // A modest page count bounds memory even for the longest permitted gift.
  if(pages.length>=12)throw Error('Gift card is too long to download');
  const data=canvas.toDataURL('image/jpeg',0.96);
  if(!data.startsWith('data:image/jpeg;base64,'))throw Error('PDF image encoding unavailable');
  const bytes=Uint8Array.from(atob(data.slice(data.indexOf(',')+1)),c=>c.charCodeAt(0));
  if(bytes.length<100||bytes[0]!==255||bytes[1]!==216)throw Error('PDF page image is invalid');
  pages.push({bytes,width:canvas.width,height:canvas.height,links});
  canvas.width=1;canvas.height=1;
 }
 function font(size,bold=false){ctx.font=(bold?'bold ':'')+size+'px Arial, sans-serif';ctx.fillStyle=ink;}
 function wrap(value,width,size,bold=false){
  font(size,bold);const lines=[];
  for(const paragraph of String(value).split(/\r?\n/)){
   let line='';for(const word of paragraph.trim().split(/\s+/u)){
    if(!word)continue;const candidate=line?line+' '+word:word;
    if(ctx.measureText(candidate).width<=width){line=candidate;continue;}
    if(line){lines.push(line);line='';}
    for(const ch of word){if(line&&ctx.measureText(line+ch).width>width){lines.push(line);line='';}line+=ch;}
   }
   if(line||!paragraph.trim())lines.push(line);
  }
  return lines.length?lines:[''];
 }
 function room(h){if(h>B-M)throw Error('Gift card content exceeds page');if(y+h>B)newPage();}
 function block(value,{size=10,bold=false,space=6,x=M,width=W-2*M,colour=ink}={}){
  const lines=wrap(value,width,size,bold),step=size*1.24;
  for(const line of lines){room(step);font(size,bold);ctx.fillStyle=colour;ctx.fillText(line,x,y);y+=step;}y+=space;
 }
 function heading(value,size=13){room(size*2.8);block(value,{size,bold:true,space:4});}
 function line(x1,y1,x2,y2){ctx.strokeStyle='#aab9c2';ctx.lineWidth=.7;ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.stroke();}
 function logoHeader(node){
  const image=node.querySelector('img'),identity=node.querySelector('.print-practice-identity');
  if(!image?.complete||!image.naturalWidth||!image.naturalHeight)throw Error('Gift card logo is not ready; please try again');
  const scale=Math.min(140/image.naturalWidth,64/image.naturalHeight),iw=image.naturalWidth*scale,ih=image.naturalHeight*scale;
  const fields=identity?[...identity.children].map(text):[text(node)];
  const x=M+155,width=W-M-x;
  const top=y,pageNumber=pages.length;ctx.drawImage(image,M,y,iw,ih);
  for(const [i,value] of fields.entries())block(value,{x,width,size:i===0?13:10,bold:i===0,space:2});
  // If an unusually long identity paginated, keep its full text rather than
  // squeezing or truncating it. All logo data stays local.
  if(pages.length===pageNumber)y=Math.max(y,top+ih);
  y+=6;room(6);line(M,y,W-M,y);y+=6;
 }
 function table(node){
  const header=[...node.tHead.rows[0].cells].map(text),rows=[...node.tBodies].flatMap(t=>[...t.rows].map(r=>[...r.cells].map(text)));
  const widths=[.13,.27,.28,.32].map(n=>n*(W-2*M));
  const drawRow=(values,head=false)=>{
   const lines=values.map((value,i)=>wrap(value,widths[i]-10,9,head)),h=Math.max(...lines.map(a=>a.length))*11.5+5;
   if(y+h>B){newPage();if(!head)drawRow(header,true);}
   if(head){ctx.fillStyle='#e6eef2';ctx.fillRect(M,y,W-2*M,h);}
   let x=M;for(let i=0;i<lines.length;i++){font(9,head);for(const [j,t] of lines[i].entries())ctx.fillText(t,x+4,y+3+j*11.5);x+=widths[i];}
   line(M,y+h,W-M,y+h);y+=h;
  };
  room(42);drawRow(header,true);for(const row of rows)drawRow(row);y+=6;
 }
 function access(node){
  const qr=node.querySelector('img'),anchor=node.querySelector('a'),instructions=node.querySelector('p');
  if(!qr?.complete||!qr.naturalWidth||!qr.naturalHeight||qr.dataset.publicUrl!==url.href||anchor?.href!==url.href)throw Error('Gift card QR is not ready or does not match the access link');
  const size=qr.naturalWidth>500?196:148,gap=16,tw=W-2*M-size-gap,title=text(node.querySelector('h2')),label=text(anchor),body=text(instructions);
  const labelLines=wrap(label,tw,11,true),bodyLines=wrap(body,tw,10),textHeight=labelLines.length*13.64+7+bodyLines.length*12.4;
  room(Math.max(size,textHeight)+32);
  heading(title);const top=y;
  // Extra quiet zone around the original QR; no smoothing when scaling.
  ctx.fillStyle='#fff';ctx.fillRect(W-M-size-4,top-4,size+8,size+8);
  ctx.imageSmoothingEnabled=false;ctx.drawImage(qr,W-M-size,top,size,size);ctx.imageSmoothingEnabled=true;
  const start=y;block(label,{size:11,bold:true,width:tw,space:7,colour:accent});
  links.push({x:M,y:start,w:tw,h:labelLines.length*13.64,url:url.href});
  // Also make the QR itself a clickable link in PDF readers.
  links.push({x:W-M-size,y:top,w:size,h:size,url:url.href});
  block(body,{width:tw,space:3});y=Math.max(y,top+size)+10;
 }
 function recoveryWords(node){
  const title=text(node.previousElementSibling);room(111);heading(title);
  const count=node.children.length;if(count!==12)throw Error('Gift card recovery placeholders are incomplete');
  const width=(W-2*M-20)/2;for(let i=0;i<count;i++){
   const x=M+(i>=6?width+20:0),top=y+(i%6)*14;font(10);ctx.fillText(String(i+1)+'.',x,top);line(x+20,top+11,x+width-4,top+11);
  }y+=88;
 }
 newPage();
 for(const node of paper.children){
  const tag=node.tagName;
  if(tag==='HEADER')logoHeader(node);
  else if(tag==='TABLE')table(node);
  else if(node.classList.contains('gift-card-schedules'))for(const t of node.querySelectorAll('table'))table(t);
  else if(node.classList.contains('gift-card-access'))access(node);
  else if(node.classList.contains('gift-card-words-title'))continue; // rendered with its blank lines as one block
  else if(node.classList.contains('gift-card-words'))recoveryWords(node);
  else if(node.classList.contains('gift-card-signatures')){
   room(96);for(const child of node.children){if(child.tagName==='H2')heading(text(child));else block(text(child),{size:9,space:6});}
  }else if(tag==='H1')heading(text(node),20);
  else if(tag==='H2')heading(text(node));
  else if(tag==='P')block(text(node),{size:node.classList.contains('gift-card-principal')?12:10,bold:node.classList.contains('gift-card-principal')||node.classList.contains('gift-card-total')||node.id==='gift-print-status',space:5});
  else throw Error('Unexpected gift card content');
 }
 seal();
 if(!pages.length||!pages.some(p=>p.links.length))throw Error('Gift card PDF missing its beneficiary access link');
 // PDF 1.4 with byte-accurate cross references and JPEG image streams. URI
 // annotation strings are escaped; no JavaScript, forms or embedded secrets.
 const enc=new TextEncoder(),chunks=[],offsets=[0];let length=0;
 const put=value=>{const bytes=typeof value==='string'?enc.encode(value):value;chunks.push(bytes);length+=bytes.length;};
 const obj=(id,body)=>{offsets[id]=length;put(id+' 0 obj\n');put(body);put('\nendobj\n');};
 const stream=(id,dict,bytes)=>{offsets[id]=length;put(id+' 0 obj\n<< '+dict+' /Length '+bytes.length+' >>\nstream\n');put(bytes);put('\nendstream\nendobj\n');};
 const literal=value=>'('+value.replace(/[\\()]/g,'\\$&')+')';
 const ids=[];let next=3;for(const page of pages){const image=next++,content=next++,pageID=next++,annots=page.links.map(()=>next++);ids.push({image,content,pageID,annots});}
 put('%PDF-1.4\n');put(new Uint8Array([37,226,227,207,211,10]));
 obj(1,'<< /Type /Catalog /Pages 2 0 R >>');obj(2,'<< /Type /Pages /Count '+pages.length+' /Kids ['+ids.map(i=>i.pageID+' 0 R').join(' ')+'] >>');
 for(const [i,page]of pages.entries()){
  const {image,content,pageID,annots}=ids[i];
  stream(image,'/Type /XObject /Subtype /Image /Width '+page.width+' /Height '+page.height+' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode',page.bytes);
  stream(content,'',enc.encode('q\n'+W+' 0 0 '+H+' 0 0 cm\n/Im0 Do\nQ\n'));
  obj(pageID,'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 '+W+' '+H+'] /Resources << /XObject << /Im0 '+image+' 0 R >> >> /Contents '+content+' 0 R /Annots ['+annots.map(n=>n+' 0 R').join(' ')+'] >>');
  for(const [j,r]of page.links.entries()){
   const rect=[r.x,H-r.y-r.h,r.x+r.w,H-r.y].map(n=>n.toFixed(2)).join(' ');
   obj(annots[j],'<< /Type /Annot /Subtype /Link /Rect ['+rect+'] /Border [0 0 0] /Contents (Open your Bitcoin gift) /A << /S /URI /URI '+literal(r.url)+' >> >>');
  }
 }
 const start=length;put('xref\n0 '+next+'\n0000000000 65535 f \n');for(let i=1;i<next;i++)put(String(offsets[i]).padStart(10,'0')+' 00000 n \n');
 put('trailer\n<< /Size '+next+' /Root 1 0 R >>\nstartxref\n'+start+'\n%%EOF\n');
 return new Blob(chunks,{type:'application/pdf'});
}
