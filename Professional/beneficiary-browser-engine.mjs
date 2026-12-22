import {validateTip,validateTransactionStatus,validateBestChain,validateOutspend,isHash,stableChainRead} from './bitcoin-service-evidence.mjs';
import {feeDecision} from './bitcoin-fees.mjs';
import {ACTIVE_NETWORK,ACTIVE_GENESIS,assertRecordNetwork} from './network-profiles.mjs';
// Public data and temporary memory only. Independent regtest service selected by user.
async function verifyBeneficiaryReleasesOnce({releases,account,network,engine,onWork=()=>{}}){
 assertRecordNetwork(network,{legacyRegtest:true});
 const keys=engine.deriveRecoveryPublicKeys(account,1),start=validateTip(await network.tip()),out=[];
 // Validate scripts/amounts as a group so an economical accumulated claim is
 // not rejected merely because one release cannot pay a standalone fee.
 for(const r of releases){assertRecordNetwork(r,{legacyRegtest:true});if(!keys.recipient.some(k=>k.publicKeyHex===r.key?.publicKeyHex&&k.path===r.key.path&&k.masterFingerprintHex===r.key.masterFingerprintHex))throw Error('Gift belongs to another beneficiary account');}
 const observations=new Map(),redemptions=new Map(),blocks=new Map();
 onWork(24*releases.length+20);
 const blockStatus=async hash=>{if(!blocks.has(hash))blocks.set(hash,JSON.parse(await network.request('/block/'+hash+'/status')));return blocks.get(hash);};
 for(const txid of new Set(releases.map(r=>r.txid))){
  const group=releases.filter(r=>r.txid===txid);engine.verifyRecoveredFunding({network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,creatorTxid:txid,creatorRawHex:group[0].rawTransactionHex,releases:group});
  const raw=await network.request('/tx/'+txid+'/hex');if(group.some(r=>r.rawTransactionHex!==raw))throw Error('Gift transaction bytes differ');
  const status=validateTransactionStatus(JSON.parse(await network.request('/tx/'+txid+'/status')),start);
  if(status.confirmed!==true||!Number.isSafeInteger(status.block_height)||status.block_height>start.height)throw Error('Gift funding not confirmed');
  validateBestChain(await blockStatus(status.block_hash),status);
  observations.set(txid,{status,spends:JSON.parse(await network.request('/tx/'+txid+'/outspends'))});
 }
 for(const r of releases){
  assertRecordNetwork(r,{legacyRegtest:true});
  const index=keys.recipient.findIndex(k=>k.publicKeyHex===r.key.publicKeyHex&&k.path===r.key.path&&k.masterFingerprintHex===r.key.masterFingerprintHex);if(index<0)throw Error('Gift belongs to another beneficiary account');
  const {status,spends}=observations.get(r.txid),spent=validateOutspend(spends,r.vout),spend=spends[r.vout];let spendingState=spent?'unknown':'unspent';
  if(spent&&spend.status!==undefined){const evidence=validateTransactionStatus(spend.status,start);if(!isHash(spend.txid))throw Error('Spending transaction reference required');if(evidence.confirmed)validateBestChain(await blockStatus(evidence.block_hash),evidence);spendingState=evidence.confirmed?'confirmed':'pending';
   if(typeof engine.inspectRedemptionTransaction!=='function')throw Error('Spending transaction verification unavailable');
   let verified=redemptions.get(spend.txid);if(!verified){const raw=await network.request('/tx/'+spend.txid+'/hex'),decoded=engine.inspectRedemptionTransaction(raw,releases);if(decoded.txid!==spend.txid)throw Error('Spending transaction bytes differ');const observed=await network.observe(raw);verified={decoded,observed};redemptions.set(spend.txid,verified);}
   const {decoded,observed}=verified;for(const input of decoded.inputs){const known=releases.find(r=>r.txid===input.txid&&r.vout===input.vout);if(known){const observedSpend=observations.get(input.txid).spends[input.vout];if(!observedSpend.spent||observedSpend.txid!==spend.txid)throw Error('Spending observations inconsistent; awaiting complete reconciliation');}}if(!decoded.inputs.some(i=>i.txid===r.txid&&i.vout===r.vout)||(spend.vin!==undefined&&(!decoded.inputs[spend.vin]||decoded.inputs[spend.vin].txid!==r.txid||decoded.inputs[spend.vin].vout!==r.vout)))throw Error('Spending transaction input differs');
   if(observed.state!==(evidence.confirmed?'CONFIRMED':'MEMPOOL OBSERVED')||evidence.confirmed&&observed.blockHash!==evidence.block_hash)throw Error('Spending observation unavailable or inconsistent; awaiting reconciliation');
  }
  out.push({...r,verificationUnavailable:false,unspent:!spent,mature:r.locktime<start.mediantime,confirmations:start.height-status.block_height+1,fundingHeight:status.block_height,fundingTime:status.block_time??null,spendingTxid:spend.txid??null,spendingState});
 }
 if(validateTip(await network.tip()).hash!==start.hash)throw Error('Chain changed during verification');
 return out;
}
async function discoverBeneficiaryOnce({account,network,engine,match,onProgress=()=>{},onCoverage=()=>{},onWork=()=>{},includeFundingHistory=false}){
 assertRecordNetwork(network,{legacyRegtest:true});
 const tip=validateTip(await network.tip()),txs=new Map();let pendingTransactions=0;
 for(let index=includeFundingHistory?0:1;index<=20;index++){
  onProgress('Checking recovery address '+index+' of 20');const derived=engine.deriveRecoveryPublicKeys(account,index||1),keys={...derived,discovery:index===0?derived.funding:derived.discovery},address=engine.address(keys.discovery);let cursor='',ended=false;const seen=new Set();
  for(let page=0;page<100;page++){
   const path='/address/'+address+'/txs'+(cursor?'/chain/'+cursor:'');
   const rows=JSON.parse(await network.request(path));
   if(!Array.isArray(rows)||rows.length>(page===0?75:25))throw Error('Invalid address history');
   onWork(5+rows.length*3);
   const confirmed=[];let pending=0;
   for(const row of rows){
    if(!row||!isHash(row.txid)||seen.has(row.txid))throw Error('Invalid/looping history');
    seen.add(row.txid);const status=validateTransactionStatus(row.status===undefined&&ACTIVE_NETWORK==='regtest'?JSON.parse(await network.request('/tx/'+row.txid+'/status')):row.status,tip);
    if(!status.confirmed){if(page!==0)throw Error('Unconfirmed transaction in confirmed history page');pending++;continue;}
    confirmed.push(row);
   }
   if(confirmed.length>25||pending>50)throw Error('Invalid history page partition');
   pendingTransactions+=pending;
   for(const row of confirmed){
    // History summaries are only a prefilter; every possible gift is checked against transaction bytes.
    if(index!==0&&Array.isArray(row.vout)&&row.vout.length>0&&row.vout.every(o=>typeof o?.scriptpubkey==='string'&&Number.isSafeInteger(o.value))&&!row.vout.some(o=>o?.scriptpubkey===engine.keyScript(keys.discovery)&&Number.isSafeInteger(o.value)&&o.value>=546))continue;
    const raw=await network.request('/tx/'+row.txid+'/hex'),tx=engine.decodeTransaction(raw);if(tx.txid!==row.txid)throw Error('Discovery TXID mismatch');if(index===0||tx.outputs.some(o=>o.scriptPubKeyHex===engine.keyScript(keys.discovery)&&o.valueSats>=546))txs.set(tx.txid,{raw,tx});}
   if(confirmed.length<25){ended=true;break;}
   cursor=confirmed.at(-1).txid;
  }if(!ended)throw Error('History pagination bound reached; inventory incomplete');
 }
 const publicOutpoints=[];for(const [txid,{raw,tx}] of txs)tx.outputs.forEach((o,vout)=>{if(/^a914[0-9a-f]{40}87$/.test(o.scriptPubKeyHex))publicOutpoints.push({network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,txid,vout,rawTransactionHex:raw});});
 onProgress('Matching public time-lock scripts locally; this can take several minutes.');
 const result=await match({network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,publicAccount:account,publicOutpoints});
 if(validateTip(await network.tip()).hash!==tip.hash)throw Error('Chain changed; repeat discovery');
 const verified=await verifyBeneficiaryReleases({releases:result.releases,account,network,engine,onWork});
 onCoverage({confirmedHistoryComplete:true,pendingTransactions,pendingHistoryComplete:false});return verified;
}
export const discoverBeneficiary=options=>stableChainRead(()=>discoverBeneficiaryOnce(options),()=>options.network.tip());
export const MAX_JADE_CLAIM_RELEASES=8;
export async function prepareBeneficiaryClaim({releases,account,network,engine,reviewedRate,onFee=()=>{}}){
 if(!releases.length)throw Error('Select a release');if(releases.length>MAX_JADE_CLAIM_RELEASES)throw Error('Select no more than eight releases per Jade claim');const fresh=await verifyBeneficiaryReleases({releases,account,network,engine});
 if(fresh.some(r=>!r.unspent||!r.mature))throw Error('Selected releases are spent or immature');
 if(new Set(fresh.map(r=>r.txid)).size!==1)throw Error('Select releases from one gift transaction at a time');
 let rate=reviewedRate,feeStatus='reviewed-fixed';
 if(rate===undefined){if(typeof network.estimateFees==='function'){const decision=feeDecision(await network.estimateFees(),{source:network.url});rate=decision.rate;feeStatus=decision.status;}else if(ACTIVE_NETWORK==='regtest'){rate=2;feeStatus='regtest-fallback';}else throw Error('Fee service required');}
 if(!Number.isSafeInteger(rate)||rate<1||rate>1000)throw Error('Invalid reviewed fee rate');
 onFee({status:feeStatus,rate});
 const keys=engine.deriveRecoveryPublicKeys(account,1);
 return engine.prepareRecoveredClaim({network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,creatorTxid:fresh[0].txid,creatorRawHex:fresh[0].rawTransactionHex,releases:fresh.map(({unspent,mature,confirmations,fundingHeight,fundingTime,spendingTxid,spendingState,verificationUnavailable,...r})=>r),destinationScriptHex:engine.keyScript(keys.destination),destinationAccount:account,rate});
}

// Retail wording, preserving technical availability separately from presentation.
export function beneficiaryReleaseStatus(r,pending=false){
 if(!r.unspent&&r.spendingState==='confirmed')return {label:'Claimed',colour:'#4444ef'};
 if(pending||r.spendingState==='pending')return {label:'Pending confirmation',colour:'#f59e0b'};
 if(!r.unspent)return {label:r.spendingState==='unknown'?'Status unavailable':'Claimed',colour:r.spendingState==='unknown'?'#667085':'#4444ef'};
 return r.mature?{label:'Unclaimed',detail:'Available to redeem',colour:'#10b981'}:{label:'Unclaimed',detail:'Not yet available',colour:'#f59e0b'};
}
// A missing lookup is not proof that an observed payment disappeared. Preserve
// last verified evidence separately; callers must recheck inputs before recovery.
export function reconcileClaimObservation(previous={},result,epoch,now=Date.now()){
 if(!Number.isSafeInteger(epoch)||epoch<0)throw Error('Invalid observation revision');
 if(epoch<=(previous.epoch??-1))return previous;
 if(!result||!['MEMPOOL OBSERVED','CONFIRMED','NOT OBSERVED'].includes(result.state)||!isHash(result.txid))throw Error('Invalid claim observation');
 if(previous.txid&&previous.txid!==result.txid)throw Error('Observation transaction changed');
 const verified=result.state!=='NOT OBSERVED';
 return {...previous,...result,confirmationChanged:result.state==='CONFIRMED'?false:!!previous.confirmationChanged||(previous.lastVerified?.state==='CONFIRMED'&&result.state==='MEMPOOL OBSERVED'),epoch,observedAt:now,lastVerified:verified?{state:result.state,at:now,blockHash:result.blockHash??null}:previous.lastVerified??null,missingCount:verified?0:(previous.missingCount??0)+1,currentAvailable:verified};
}
export function claimObservationTitle(o){
 if(o.conflict)return 'Conflicting spend observed — do not resend';
 if(o.currentAvailable===false&&o.lastVerified?.state==='CONFIRMED')return 'Confirmation needs rechecking';
 if(o.currentAvailable===false&&o.lastVerified?.state==='MEMPOOL OBSERVED')return o.inputsUnspent&&o.missingCount>=3?'Payment not currently observed — review recovery':'Payment status temporarily unavailable';
 if(o.state==='CONFIRMED')return 'Payment confirmed';
 if(o.state==='MEMPOOL OBSERVED')return 'Payment submitted — confirmation pending';
 if(o.lastVerified?.state==='CONFIRMED')return 'Confirmation needs rechecking';
 if(o.lastVerified?.state==='MEMPOOL OBSERVED')return o.inputsUnspent&&o.missingCount>=3?'Payment not currently observed — review recovery':'Payment submitted — confirmation pending';
 return 'Submission outcome uncertain — do not resend automatically';
}

async function inspectLinkedGiftOnce({token,network,engine,account=null,onPublicGift=()=>{},onSnapshot=()=>{},onWork=()=>{}}){
 assertRecordNetwork(network,{legacyRegtest:true});const locator=engine.inspectGiftAccess(token),tip=validateTip(await network.tip());
 const raw=await network.request('/tx/'+locator.txid+'/hex'),gift=engine.inspectGiftAccess(token,raw),state=validateTransactionStatus(JSON.parse(await network.request('/tx/'+gift.txid+'/status')),tip);
 const partial=gift.releases.map(r=>({...r,verificationUnavailable:true,unspent:false,mature:false,spendingState:'unknown',...(!state.confirmed?{fundingPending:true}:{})}));
 if(!state.confirmed){onPublicGift(partial);if(account)throw Error('Gift funding not confirmed');return partial;}validateBestChain(JSON.parse(await network.request('/block/'+state.block_hash+'/status')),state);onPublicGift(partial);
 const spends=JSON.parse(await network.request('/tx/'+gift.txid+'/outspends'));const keys=account?engine.deriveRecoveryPublicKeys(account,1):null;
 const rows=gift.releases.map(r=>{const spent=validateOutspend(spends,r.vout),spend=spends[r.vout],key=keys?.recipient.find(k=>k.publicKeyHex===r.publicKeyHex);if(keys&&!key)throw Error('This gift belongs to another dedicated wallet');return {...r,...(key?{key}:{}),unspent:!spent,mature:r.locktime<tip.mediantime,confirmations:tip.height-state.block_height+1,fundingHeight:state.block_height,fundingTime:state.block_time??null,spendingTxid:spend.txid??null,spendingState:spent?'unknown':'unspent'};});
 if(account)return verifyBeneficiaryReleases({releases:rows,account,network,engine,onWork});
 onWork(rows.length*24+20);
 for(const row of rows){const spend=spends[row.vout];if(!row.unspent&&spend.status!==undefined){const evidence=validateTransactionStatus(spend.status,tip);if(!isHash(spend.txid))throw Error('Spending reference required');if(evidence.confirmed)validateBestChain(JSON.parse(await network.request('/block/'+evidence.block_hash+'/status')),evidence);row.spendingState=evidence.confirmed?'confirmed':'pending';}}
 for(const txid of new Set(rows.filter(r=>!r.unspent&&r.spendingState!=='unknown').map(r=>r.spendingTxid))){
  if(typeof engine.inspectRedemptionTransaction!=='function')throw Error('Spending transaction verification unavailable');const raw=await network.request('/tx/'+txid+'/hex'),decoded=engine.inspectRedemptionTransaction(raw,rows),observed=await network.observe(raw);if(decoded.txid!==txid)throw Error('Spending transaction bytes differ');
  for(const input of decoded.inputs){const known=rows.find(r=>r.txid===input.txid&&r.vout===input.vout);if(known&&(!spends[known.vout].spent||spends[known.vout].txid!==txid))throw Error('Spending observations inconsistent; awaiting complete reconciliation');}
  for(const row of rows.filter(r=>r.spendingTxid===txid)){const spend=spends[row.vout];if(!decoded.inputs.some(i=>i.txid===row.txid&&i.vout===row.vout))throw Error('Spending transaction input differs');if(observed.state!==(row.spendingState==='confirmed'?'CONFIRMED':'MEMPOOL OBSERVED')||row.spendingState==='confirmed'&&observed.blockHash!==spend.status.block_hash)throw Error('Spending observation unavailable or inconsistent; awaiting reconciliation');}
 }
 if(validateTip(await network.tip()).hash!==tip.hash)throw Error('Chain changed during gift verification');onSnapshot({tip:tip.hash,spends});return rows;
}

export const verifyBeneficiaryReleases=options=>stableChainRead(()=>verifyBeneficiaryReleasesOnce(options),()=>options.network.tip());
export const inspectLinkedGift=options=>stableChainRead(()=>inspectLinkedGiftOnce(options),()=>options.network.tip(),{retryState:options.retryState});

export function redemptionFeeAdvisory(principalSats,feeSats){
 if(!Number.isSafeInteger(principalSats)||principalSats<=0||!Number.isSafeInteger(feeSats)||feeSats<0||feeSats>=principalSats)throw Error('Invalid redemption accounting');
 return BigInt(feeSats)*100n>BigInt(principalSats)*5n;
}
export function giftAccounting(rows,pending=()=>false){
 const total=rows.reduce((n,r)=>n+r.valueSats,0),uncertain=rows.some(r=>r.verificationUnavailable||r.spendingState==='unknown'||r.spendingState==='pending'||pending(r.id));
 return {totalSats:total,remainingSats:uncertain?null:rows.filter(r=>r.unspent).reduce((n,r)=>n+r.valueSats,0),availableSats:rows.filter(r=>!r.verificationUnavailable&&r.unspent&&r.mature&&!pending(r.id)).reduce((n,r)=>n+r.valueSats,0),complete:rows.length>0&&!uncertain&&rows.every(r=>!r.unspent&&r.spendingState==='confirmed')};
}

// Public history only. Partial/shared transactions never receive invented fees.
export async function redemptionHistory(rows,network,engine){
 const records=[];
 for(const txid of new Set(rows.filter(r=>r.spendingTxid).map(r=>r.spendingTxid))){
  try{const raw=await network.request('/tx/'+txid+'/hex'),decoded=engine.inspectRedemptionTransaction(raw,rows);if(decoded.txid!==txid)throw Error('Redemption bytes differ');
   const members=rows.filter(r=>r.spendingTxid===txid);if(members.some(r=>!decoded.inputs.some(i=>i.txid===r.txid&&i.vout===r.vout)))throw Error('Redemption does not spend the recorded release');
   const observed=await network.observe(raw);if(observed.state==='NOT OBSERVED')throw Error('Redemption currently unavailable');
   records.push({...decoded,state:observed.state,confirmedAt:observed.blockTime??null,observation:observed,rawTransactionHex:raw,ids:members.map(r=>r.id)});
  }catch(error){records.push({txid,accountingAvailable:false,state:'UNAVAILABLE',reason:error.message});}
 }
 return records;
}

// Presentation only: none of these states grants spending or broadcast authority.
export function paymentPresentation(o={},phase=''){
 const last=o.lastVerified,confirmed=o.state==='CONFIRMED'&&o.currentAvailable!==false,observed=o.state==='MEMPOOL OBSERVED'&&o.currentAvailable!==false;
 if(o.conflict||o.confirmationChanged||o.issue?.material)return {kind:'attention',title:'Your payment needs attention',description:'Payment evidence needs checking. Do not send this payment again.',notice:o.issue?.message||'Conflicting spend or changed confirmation evidence. Retain your receipt and check again.',canFinish:false};
 if(o.state==='NOT OBSERVED'&&o.inputsUnspent===true&&o.missingCount>=3)return {kind:'attention',title:'Your payment status needs checking',description:'The selected service repeatedly reports this payment absent and its inputs unspent.',notice:'Earlier network observation is retained. This may be a dropped payment or inconsistent service evidence. Do not resend automatically; retain your exact receipt.',canFinish:false};
 if(confirmed)return {kind:'confirmed',title:'Your Bitcoin payment is confirmed',description:'Your redemption is complete.',notice:'',canFinish:true};
 if(last?.state==='CONFIRMED')return {kind:'confirmed-last',title:'Your Bitcoin payment was confirmed',description:'Confirmation was verified at the last successful check.',notice:'Current verification is temporarily unavailable. Last verified '+new Date(last.at).toUTCString()+'.',canFinish:true};
 if(observed||last?.state==='MEMPOOL OBSERVED')return {kind:'pending',title:'Your Bitcoin has been sent',description:'Awaiting Bitcoin network confirmation. You may safely leave this page.',notice:o.currentAvailable===false?'Updates are temporarily unavailable. Last verified '+new Date(last.at).toUTCString()+'. This is not a new submission failure.':'',canFinish:true};
 if(phase==='SUBMISSION ACCEPTED')return {kind:'submitted',title:'Your payment has been submitted',description:'Checking Bitcoin network acceptance. Do not submit this payment again.',notice:o.currentAvailable===false?'Status updates are temporarily unavailable. Your exact signed receipt is retained.':'',canFinish:false};
 return {kind:'uncertain',title:'Your payment status needs checking',description:'The submission outcome is uncertain. Do not send this payment again.',notice:'Your exact signed receipt is retained. Check the payment status before considering recovery.',canFinish:false};
}
