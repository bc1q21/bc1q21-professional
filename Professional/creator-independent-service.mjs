import {requireHostedTransactionNetwork} from './network-profiles.mjs';
import {readServiceText,validateTransactionStatus,validateBestChain,validateOutspend} from './bitcoin-service-evidence.mjs';
import {fetchFeeQuote,feeDecision} from './bitcoin-fees.mjs';
import {ACTIVE_NETWORK,ACTIVE_GENESIS,assertActiveEngine,assertRecordNetwork} from './network-profiles.mjs';
// Read-only independent Esplora connection. Never a bc1q21 relay or coordinator.
export function independentServiceURL(value,applicationOrigin){
 const u=new URL(value);
 if(u.username||u.password||u.search||u.hash||u.origin===applicationOrigin||/(^|\.)bc1q21\.com$/i.test(u.hostname))throw Error('Choose an independent service, not this application or bc1q21');
 if(u.protocol!=='https:'&&!(u.protocol==='http:'&&['127.0.0.1','localhost','[::1]'].includes(u.hostname)))throw Error('Use HTTPS, or a local-only HTTP regtest service');
 return u.href.replace(/\/$/,'');
}
const waitForFunding=message=>{const error=Error(message);error.waitForConfirmation=true;return error;};
export async function inspectIndependentFunding({url,wallet,outpoints,engine,applicationOrigin,fetcher=fetch,includeFees=true,allowUnconfirmed=false,requiredSats=null}){
 requireHostedTransactionNetwork(); assertActiveEngine(engine);assertRecordNetwork(wallet,{legacyRegtest:true});
 const base=independentServiceURL(url,applicationOrigin),get=async(path,text=false)=>{
  const r=await fetcher(base+path,{method:'GET',credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(15000)});
  if(!r.ok)throw Error('Independent service unavailable: HTTP '+r.status);
  const data=await readServiceText(r);if(data.length>2000000)throw Error('Service response too large');return text?data.trim():JSON.parse(data);
 };
 if(await get('/block-height/0',true)!==ACTIVE_GENESIS)throw Error('Bitcoin network/genesis mismatch');
 const tip=await get('/blocks/tip/hash',true);if(!/^[0-9a-f]{64}$/.test(tip))throw Error('Invalid independent chain tip');
 const block=await get('/block/'+tip);if(block.id!==tip||!Number.isSafeInteger(block.height)||block.height<0)throw Error('Invalid independent tip evidence');
 const address=engine.address(wallet.creator),script=engine.keyScript(wallet.creator),all=await get('/address/'+encodeURIComponent(address)+'/utxo');
 if(!Array.isArray(all)||all.length>1000)throw Error('Unsupported funding response');
 const confirmed=all.filter(u=>u.status?.confirmed===true);
 if(requiredSats!==null&&(!Number.isSafeInteger(requiredSats)||requiredSats<1))throw Error('Invalid required funding amount');
 const confirmedTotal=confirmed.reduce((sum,u)=>{if(!Number.isSafeInteger(u.value)||u.value<1||!Number.isSafeInteger(sum+u.value))throw Error('Invalid confirmed funding amount');return sum+u.value;},0);
 const candidates=allowUnconfirmed&&!(requiredSats!==null&&confirmedTotal>=requiredSats)?all:confirmed;let pendingParent=null;const verifiedPending=new Map();
 let selected=candidates;
 if(outpoints?.length){selected=outpoints.map(o=>{const matches=candidates.filter(u=>u.txid===o.txid&&u.vout===o.vout);if(matches.length!==1)throw Error('Selected funding output is missing, unconfirmed or ambiguous');return matches[0];});}
 if(!selected.length||selected.length>20)throw Error('Select 1–20 confirmed '+ACTIVE_NETWORK+' funding outputs');
 const seen=new Set(),inputs=[];
 for(const u of selected){
  if(!/^[0-9a-f]{64}$/.test(u.txid)||!Number.isSafeInteger(u.vout)||u.vout<0||!Number.isSafeInteger(u.value)||u.value<=0)throw Error('Invalid funding outpoint');
  const id=u.txid+':'+u.vout;if(seen.has(id))throw Error('Duplicate funding outpoint');seen.add(id);
  const fundingTxHex=await get('/tx/'+u.txid+'/hex',true),raw=engine.decodeTransaction(fundingTxHex),o=raw.outputs[u.vout];
  if(raw.txid!==u.txid||!o||o.scriptPubKeyHex!==script||o.valueSats!==u.value)throw Error('Funding raw transaction, script or amount mismatch');
  const status=validateTransactionStatus(await get('/tx/'+u.txid+'/status'),{height:block.height});
  if(status.confirmed){
   validateBestChain(await get('/block/'+status.block_hash+'/status'),status);
  }else{
   if(!allowUnconfirmed)throw Error('Funding not confirmed');
   if(pendingParent&&pendingParent!==u.txid)throw waitForFunding('Payment detected. Waiting for confirmation of multiple pending payments; do not deposit again.');
   pendingParent=u.txid;
   if(verifiedPending.has(u.txid)&&verifiedPending.get(u.txid)!==fundingTxHex)throw Error('Funding parent bytes changed');
   if(!verifiedPending.has(u.txid)){
   if(typeof engine.fundingParentDetails!=='function')throw waitForFunding('Payment detected. Waiting for confirmed funding; parent verification unavailable.');
   const parent=engine.fundingParentDetails(fundingTxHex);
   if(parent.txid!==u.txid||parent.coinbase||!Number.isSafeInteger(parent.virtualSize)||parent.virtualSize<1||parent.virtualSize>100000||!Array.isArray(parent.inputs)||!parent.inputs.length||parent.inputs.length>20||parent.inputs.some(i=>!i.segwit))throw waitForFunding('Payment detected. This payment needs Bitcoin confirmation before it can be used.');
   let total=0;const prevSeen=new Set();
   for(const input of parent.inputs){
    if(!/^[a-f0-9]{64}$/.test(input.txid)||!Number.isSafeInteger(input.vout)||input.vout<0||prevSeen.has(input.txid+':'+input.vout))throw Error('Invalid funding parent input');prevSeen.add(input.txid+':'+input.vout);
    const previous=engine.decodeTransaction(await get('/tx/'+input.txid+'/hex',true)),output=previous.outputs[input.vout];
    if(previous.txid!==input.txid||!output||!Number.isSafeInteger(output.valueSats)||output.valueSats<0)throw Error('Funding parent previous output mismatch');
    const previousStatus=validateTransactionStatus(await get('/tx/'+input.txid+'/status'),{height:block.height});
    if(!previousStatus.confirmed)throw waitForFunding('Payment detected. Waiting for its earlier payment to confirm; do not deposit again.');
    validateBestChain(await get('/block/'+previousStatus.block_hash+'/status'),previousStatus);
    const previousSpends=await get('/tx/'+input.txid+'/outspends');
    if(!validateOutspend(previousSpends,input.vout)||previousSpends[input.vout].txid!==u.txid)throw Error('Funding parent replaced, conflicted or not observed');
    total+=output.valueSats;if(!Number.isSafeInteger(total))throw Error('Funding parent amount outside safe range');
   }
   const outputTotal=raw.outputs.reduce((sum,o)=>sum+o.valueSats,0),fee=total-outputTotal;
   if(!Number.isSafeInteger(outputTotal)||!Number.isSafeInteger(fee)||fee<1)throw waitForFunding('Payment detected. Waiting for this zero-fee payment to confirm; do not deposit again.');
   const refreshed=validateTransactionStatus(await get('/tx/'+u.txid+'/status'),{height:block.height});
   if(refreshed.confirmed)validateBestChain(await get('/block/'+refreshed.block_hash+'/status'),refreshed);
    verifiedPending.set(u.txid,fundingTxHex);
   }
  }
  const spent=await get('/tx/'+u.txid+'/outspends');if(validateOutspend(spent,u.vout))throw Error('Funding output spent or unavailable');
  inputs.push({txid:u.txid,vout:u.vout,valueSats:o.valueSats,scriptPubKeyHex:script,fundingTxHex});
 }
 let feeQuote=null,feeEstimate=null;
 if(includeFees){feeQuote=await fetchFeeQuote({request:path=>get(path,true),source:base});feeEstimate=feeDecision(feeQuote,{source:base}).estimate;}
 if(await get('/blocks/tip/hash',true)!==tip)throw Error('Chain changed during funding verification; refresh');
 return {network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,url:base,address,utxos:inputs,...(allowUnconfirmed?{unconfirmedFunding:!!pendingParent}:{}),pendingOutputCount:all.filter(u=>u.status?.confirmed!==true).length,feeEstimate,feeQuote,tip:{hash:tip,height:block.height},observedAt:Date.now(),source:'CUSTOMER_SELECTED_INDEPENDENT_SERVICE',consensusIndependentlyValidated:false};
}

// Prevent a fresh-deposit prompt for a dedicated wallet that already made a gift.
// Read-only, bounded spent-inclusive history; no wallet-wide query or new protocol.
export async function inspectExistingCreatorGift({network,registration,plan,engine}){
 assertActiveEngine(engine);assertRecordNetwork(network,{legacyRegtest:true});assertRecordNetwork(registration.wallet,{legacyRegtest:true});
 const address=engine.address(registration.wallet.creator),tip=await network.tip();let cursor='';const seen=new Set();
 for(let page=0;page<100;page++){
  const rows=JSON.parse(await network.request('/address/'+address+'/txs'+(cursor?'/chain/'+cursor:'')));
  if(!Array.isArray(rows)||rows.length>(page?25:75))throw Error('Invalid existing-funding history');
  const confirmed=[];let pending=0;
  for(const row of rows){if(!row||!/^[a-f0-9]{64}$/.test(row.txid)||seen.has(row.txid))throw Error('Invalid or looping funding history');seen.add(row.txid);
   const status=validateTransactionStatus(row.status===undefined&&ACTIVE_NETWORK==='regtest'?JSON.parse(await network.request('/tx/'+row.txid+'/status')):row.status,tip);
   if(status.confirmed)confirmed.push(row);else{if(page)throw Error('Unconfirmed funding-history cursor');pending++;}
   const raw=await network.request('/tx/'+row.txid+'/hex');if(engine.decodeTransaction(raw).txid!==row.txid)throw Error('Funding-history bytes changed');const gift=engine.inspectWalletGift(raw,registration,plan);if(gift){const observed=await network.observe(raw);if(observed.state==='CONFIRMED'||observed.state==='MEMPOOL OBSERVED')return {...gift,...observed};}
  }
  if(confirmed.length>25||pending>50)throw Error('Invalid history partition');if(confirmed.length<25){if((await network.tip()).hash!==tip.hash)throw Error('Chain changed during history check; refresh without depositing again');return null;}cursor=confirmed.at(-1).txid;
 }
 throw Error('Existing-funding history incomplete; do not infer an empty wallet or deposit again');
}
