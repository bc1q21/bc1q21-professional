import {validateTip,validateTransactionStatus,validateBestChain,validateOutspend,isHash} from './bitcoin-service-evidence.mjs';
import {feeDecision} from './bitcoin-fees.mjs';
import {ACTIVE_NETWORK,ACTIVE_GENESIS,assertRecordNetwork} from './network-profiles.mjs';
// Public data and temporary memory only. Independent regtest service selected by user.
export async function verifyBeneficiaryReleases({releases,account,network,engine}){
 assertRecordNetwork(network,{legacyRegtest:true});
 const keys=engine.deriveRecoveryPublicKeys(account,1),start=validateTip(await network.tip()),out=[];
 // Validate scripts/amounts as a group so an economical accumulated claim is
 // not rejected merely because one release cannot pay a standalone fee.
 for(const r of releases){assertRecordNetwork(r,{legacyRegtest:true});if(!keys.recipient.some(k=>k.publicKeyHex===r.key?.publicKeyHex&&k.path===r.key.path&&k.masterFingerprintHex===r.key.masterFingerprintHex))throw Error('Gift belongs to another beneficiary account');}
 const observations=new Map();
 for(const txid of new Set(releases.map(r=>r.txid))){
  const group=releases.filter(r=>r.txid===txid);engine.verifyRecoveredFunding({network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,creatorTxid:txid,creatorRawHex:group[0].rawTransactionHex,releases:group});
  const raw=await network.request('/tx/'+txid+'/hex');if(group.some(r=>r.rawTransactionHex!==raw))throw Error('Gift transaction bytes differ');
  const status=validateTransactionStatus(JSON.parse(await network.request('/tx/'+txid+'/status')),start);
  if(status.confirmed!==true||!Number.isSafeInteger(status.block_height)||status.block_height>start.height)throw Error('Gift funding not confirmed');
  validateBestChain(JSON.parse(await network.request('/block/'+status.block_hash+'/status')),status);
  observations.set(txid,{status,spends:JSON.parse(await network.request('/tx/'+txid+'/outspends'))});
 }
 for(const r of releases){
  assertRecordNetwork(r,{legacyRegtest:true});
  const index=keys.recipient.findIndex(k=>k.publicKeyHex===r.key.publicKeyHex&&k.path===r.key.path&&k.masterFingerprintHex===r.key.masterFingerprintHex);if(index<0)throw Error('Gift belongs to another beneficiary account');
  const {status,spends}=observations.get(r.txid),spent=validateOutspend(spends,r.vout),spend=spends[r.vout];let spendingState=spent?'unknown':'unspent';
  if(spent&&spend.status!==undefined){const evidence=validateTransactionStatus(spend.status,start);if(!isHash(spend.txid))throw Error('Spending transaction reference required');if(evidence.confirmed)validateBestChain(JSON.parse(await network.request('/block/'+evidence.block_hash+'/status')),evidence);spendingState=evidence.confirmed?'confirmed':'pending';}
  out.push({...r,unspent:!spent,mature:r.locktime<start.mediantime,confirmations:start.height-status.block_height+1,fundingHeight:status.block_height,fundingTime:status.block_time??null,spendingTxid:spend.txid??null,spendingState});
 }
 if(validateTip(await network.tip()).hash!==start.hash)throw Error('Chain changed during verification');
 return out;
}
export async function discoverBeneficiary({account,network,engine,match,onProgress=()=>{},onCoverage=()=>{},includeFundingHistory=false}){
 assertRecordNetwork(network,{legacyRegtest:true});
 const tip=validateTip(await network.tip()),txs=new Map();let pendingTransactions=0;
 for(let index=includeFundingHistory?0:1;index<=20;index++){
  onProgress('Checking recovery address '+index+' of 20');const derived=engine.deriveRecoveryPublicKeys(account,index||1),keys={...derived,discovery:index===0?derived.funding:derived.discovery},address=engine.address(keys.discovery);let cursor='',ended=false;const seen=new Set();
  for(let page=0;page<100;page++){
   const path='/address/'+address+'/txs'+(cursor?'/chain/'+cursor:'');
   const rows=JSON.parse(await network.request(path));
   if(!Array.isArray(rows)||rows.length>(page===0?75:25))throw Error('Invalid address history');
   const confirmed=[];let pending=0;
   for(const row of rows){
    if(!row||!isHash(row.txid)||seen.has(row.txid))throw Error('Invalid/looping history');
    seen.add(row.txid);const status=validateTransactionStatus(row.status===undefined&&ACTIVE_NETWORK==='regtest'?JSON.parse(await network.request('/tx/'+row.txid+'/status')):row.status,tip);
    if(!status.confirmed){if(page!==0)throw Error('Unconfirmed transaction in confirmed history page');pending++;continue;}
    confirmed.push(row);
   }
   if(confirmed.length>25||pending>50)throw Error('Invalid history page partition');
   pendingTransactions+=pending;
   for(const row of confirmed){const raw=await network.request('/tx/'+row.txid+'/hex'),tx=engine.decodeTransaction(raw);if(tx.txid!==row.txid)throw Error('Discovery TXID mismatch');if(index===0||tx.outputs.some(o=>o.scriptPubKeyHex===engine.keyScript(keys.discovery)&&o.valueSats>=546))txs.set(tx.txid,{raw,tx});}
   if(confirmed.length<25){ended=true;break;}
   cursor=confirmed.at(-1).txid;
  }if(!ended)throw Error('History pagination bound reached; inventory incomplete');
 }
 const publicOutpoints=[];for(const [txid,{raw,tx}] of txs)tx.outputs.forEach((o,vout)=>{if(/^a914[0-9a-f]{40}87$/.test(o.scriptPubKeyHex))publicOutpoints.push({network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,txid,vout,rawTransactionHex:raw});});
 onProgress('Matching public time-lock scripts locally; this can take several minutes.');
 const result=await match({network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,publicAccount:account,publicOutpoints});
 if(validateTip(await network.tip()).hash!==tip.hash)throw Error('Chain changed; repeat discovery');
 const verified=await verifyBeneficiaryReleases({releases:result.releases,account,network,engine});
 onCoverage({confirmedHistoryComplete:true,pendingTransactions,pendingHistoryComplete:false});return verified;
}
export async function prepareBeneficiaryClaim({releases,account,network,engine,reviewedRate,onFee=()=>{}}){
 if(!releases.length)throw Error('Select a release');const fresh=await verifyBeneficiaryReleases({releases,account,network,engine});
 if(fresh.some(r=>!r.unspent||!r.mature))throw Error('Selected releases are spent or immature');
 if(new Set(fresh.map(r=>r.txid)).size!==1)throw Error('Select releases from one gift transaction at a time');
 let rate=reviewedRate,feeStatus='reviewed-fixed';
 if(rate===undefined){if(typeof network.estimateFees==='function'){const decision=feeDecision(await network.estimateFees(),{source:network.url});rate=decision.rate;feeStatus=decision.status;}else if(ACTIVE_NETWORK==='regtest'){rate=2;feeStatus='regtest-fallback';}else throw Error('Fee service required');}
 if(!Number.isSafeInteger(rate)||rate<1||rate>1000)throw Error('Invalid reviewed fee rate');
 onFee({status:feeStatus,rate});
 const keys=engine.deriveRecoveryPublicKeys(account,1);
 return engine.prepareRecoveredClaim({network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,creatorTxid:fresh[0].txid,creatorRawHex:fresh[0].rawTransactionHex,releases:fresh.map(({unspent,mature,confirmations,fundingHeight,fundingTime,spendingTxid,spendingState,...r})=>r),destinationScriptHex:engine.keyScript(keys.destination),rate});
}

// Retail wording, preserving technical availability separately from presentation.
export function beneficiaryReleaseStatus(r,pending=false){
 if(!r.unspent&&r.spendingState==='confirmed')return {label:'Claimed',colour:'#4444ef'};
 if(pending||r.spendingState==='pending')return {label:'Pending confirmation',colour:'#f59e0b'};
 if(!r.unspent)return {label:r.spendingState==='unknown'?'Status unavailable':'Claimed',colour:r.spendingState==='unknown'?'#667085':'#4444ef'};
 return r.mature?{label:'Ready',colour:'#10b981'}:{label:'Locked',colour:'#f59e0b'};
}
// A missing lookup is not proof that an observed payment disappeared. Preserve
// last verified evidence separately; callers must recheck inputs before recovery.
export function reconcileClaimObservation(previous={},result,epoch,now=Date.now()){
 if(!Number.isSafeInteger(epoch)||epoch<0)throw Error('Invalid observation revision');
 if(epoch<=(previous.epoch??-1))return previous;
 if(!result||!['MEMPOOL OBSERVED','CONFIRMED','NOT OBSERVED'].includes(result.state)||!isHash(result.txid))throw Error('Invalid claim observation');
 if(previous.txid&&previous.txid!==result.txid)throw Error('Observation transaction changed');
 const verified=result.state!=='NOT OBSERVED';
 return {...previous,...result,epoch,observedAt:now,lastVerified:verified?{state:result.state,at:now,blockHash:result.blockHash??null}:previous.lastVerified??null,missingCount:verified?0:(previous.missingCount??0)+1,currentAvailable:verified};
}
export function claimObservationTitle(o){
 if(o.conflict)return 'Conflicting spend observed — do not resend';
 if(o.state==='CONFIRMED')return 'Payment confirmed';
 if(o.state==='MEMPOOL OBSERVED')return 'Payment submitted — confirmation pending';
 if(o.lastVerified?.state==='CONFIRMED')return 'Confirmation needs rechecking';
 if(o.lastVerified?.state==='MEMPOOL OBSERVED')return o.inputsUnspent&&o.missingCount>=3?'Payment not currently observed — review recovery':'Payment submitted — confirmation pending';
 return 'Submission outcome uncertain — do not resend automatically';
}

export async function inspectLinkedGift({token,network,engine,account=null}){
 assertRecordNetwork(network,{legacyRegtest:true});const locator=engine.inspectGiftAccess(token),tip=validateTip(await network.tip());
 const raw=await network.request('/tx/'+locator.txid+'/hex'),gift=engine.inspectGiftAccess(token,raw),state=validateTransactionStatus(JSON.parse(await network.request('/tx/'+gift.txid+'/status')),tip);
 if(!state.confirmed)throw Error('Gift funding not confirmed');validateBestChain(JSON.parse(await network.request('/block/'+state.block_hash+'/status')),state);
 const spends=JSON.parse(await network.request('/tx/'+gift.txid+'/outspends'));const keys=account?engine.deriveRecoveryPublicKeys(account,1):null;
 const rows=gift.releases.map(r=>{const spent=validateOutspend(spends,r.vout),spend=spends[r.vout],key=keys?.recipient.find(k=>k.publicKeyHex===r.publicKeyHex);if(keys&&!key)throw Error('This gift belongs to another dedicated wallet');return {...r,...(key?{key}:{}),unspent:!spent,mature:r.locktime<tip.mediantime,confirmations:tip.height-state.block_height+1,fundingHeight:state.block_height,fundingTime:state.block_time??null,spendingTxid:spend.txid??null,spendingState:spent?'unknown':'unspent'};});
 if(account)return verifyBeneficiaryReleases({releases:rows,account,network,engine});
 for(const row of rows){const spend=spends[row.vout];if(!row.unspent&&spend.status!==undefined){const evidence=validateTransactionStatus(spend.status,tip);if(!isHash(spend.txid))throw Error('Spending reference required');if(evidence.confirmed)validateBestChain(JSON.parse(await network.request('/block/'+evidence.block_hash+'/status')),evidence);row.spendingState=evidence.confirmed?'confirmed':'pending';}}
 if(validateTip(await network.tip()).hash!==tip.hash)throw Error('Chain changed during gift verification');return rows;
}
