import {readServiceText,validateTip,validateTransactionStatus,validateBestChain,stableChainRead} from './bitcoin-service-evidence.mjs';
import {fetchFeeQuote} from './bitcoin-fees.mjs';
import {ACTIVE_NETWORK,ACTIVE_GENESIS,assertActiveEngine,assertRecordNetwork,requireHostedTransactionNetwork} from './network-profiles.mjs';
import {independentServiceURL} from './creator-independent-service.mjs';
const submitting=new WeakSet(),bindings=new WeakMap();
const diagnostic=value=>String(value).replace(/[\u0000-\u001f\u007f]/g,' ').replace(/[a-f0-9]{64,}/gi,'[transaction data]').replace(/\s+/g,' ').slice(0,160);
class ServiceHTTPError extends Error{constructor(status,text){super('Bitcoin service HTTP '+status+': '+diagnostic(text));this.status=status;}}
const known=e=>/already.{0,30}(known|mempool|blockchain|chain)|txn-already/i.test(e.message);
// Submission outcome and current indexing observation are deliberately separate.
export function submissionDescription(state,observation=state.state){
 if(observation==='CONFIRMED'||observation==='MEMPOOL OBSERVED')return observation;
 const phase=state.phase;
 if(phase==='SUBMISSION REJECTED')return 'Broadcast explicitly rejected · '+observation;
 if(phase==='SUBMISSION UNKNOWN')return 'Broadcast outcome uncertain · '+observation;
 if(phase==='SUBMISSION ACCEPTED')return 'Submission accepted by selected service · '+observation;
 if(phase==='SUBMISSION IN PROGRESS')return 'Broadcast submission in progress';
 return observation;
}
export function transactionNetwork({url,engine,applicationOrigin,fetcher=fetch,readRetryState}){
 assertActiveEngine(engine);const base=independentServiceURL(url,applicationOrigin);
 async function transport(path,{raw,optional=false}={}){
  const r=await fetcher(base+path,{method:raw===undefined?'GET':'POST',body:raw,headers:raw===undefined?{}:{'Content-Type':'text/plain'},credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(20000)});
  const text=await readServiceText(r);if(text.length>2000000)throw Error('Oversize Bitcoin service response');
  if(optional&&r.status===404)return null;
  if(!r.ok)throw new ServiceHTTPError(r.status,text);return text;
 }
 async function request(path,options={}){
  if(Object.keys(options).some(k=>k!=='optional'))throw Error('Read-only transport does not accept submission options');
  return transport(path,{optional:options.optional});
 }
 async function tip(){
  if(await request('/block-height/0')!==ACTIVE_GENESIS)throw Error('Bitcoin network/genesis mismatch');
  const hash=await request('/blocks/tip/hash');if(!/^[0-9a-f]{64}$/.test(hash))throw Error('Invalid tip');
  let text;try{text=await request('/block/'+hash);}catch(error){if(error instanceof ServiceHTTPError&&error.status===404)error.code='TIP_BLOCK_UNAVAILABLE';throw error;}
  const b=JSON.parse(text);if(b.id!==hash||!Number.isSafeInteger(b.height)||!Number.isSafeInteger(b.mediantime))throw Error('Invalid tip evidence');return validateTip({...b,hash});
 }
 async function observeOnce(raw){
  const expected=engine.decodeTransaction(raw),t=await tip();const text=await request('/tx/'+expected.txid+'/status',{optional:true});
  if(text===null)return {state:'NOT OBSERVED',txid:expected.txid,tip:t};
  const status=validateTransactionStatus(JSON.parse(text),t),chainRaw=await request('/tx/'+expected.txid+'/hex',{optional:true});
  if(chainRaw===null){
   if(status.confirmed)throw Error('Confirmed status but transaction bytes unavailable; observation inconsistent');
   // Esplora returns confirmed:false even when it has never seen this TXID.
   if(await request('/blocks/tip/hash')!==t.hash)throw Error('Chain changed; refresh');
   return {state:'NOT OBSERVED',txid:expected.txid,tip:t};
  }
  // Decode first: malformed service data is unavailable evidence, not a verified
  // byte substitution. Preserve exact-byte rejection for a decodable transaction.
  const decoded=engine.decodeTransaction(chainRaw);
  if(chainRaw!==raw||decoded.txid!==expected.txid)throw Object.assign(Error('Observed transaction bytes differ'),{code:'OBSERVED_TRANSACTION_MISMATCH'});
  if(await request('/blocks/tip/hash')!==t.hash)throw Error('Chain changed; refresh');
  if(status.confirmed===false)return {state:'MEMPOOL OBSERVED',txid:expected.txid,confirmations:0,tip:t};
  const b=JSON.parse(await request('/block/'+status.block_hash+'/status'));
  try{validateBestChain(b,status);}catch(error){
   if(b?.in_best_chain===false&&(b.height===undefined||b.height===status.block_height))error.code='OBSERVED_CONFIRMATION_CONFLICT';
   throw error;
  }
  if(await request('/blocks/tip/hash')!==t.hash)throw Error('Chain changed; refresh');
  return {state:'CONFIRMED',txid:expected.txid,blockHash:status.block_hash,blockTime:status.block_time??null,confirmations:t.height-status.block_height+1,tip:t};
 }
 const observe=raw=>stableChainRead(()=>observeOnce(raw),tip,{retryState:readRetryState});
 async function send({raw,state,revalidate,authorizeRetry,beforeSubmit},retry){
  requireHostedTransactionNetwork();assertRecordNetwork(state,{legacyRegtest:true});
  if(submitting.has(state))throw Error('Submission already in progress');
  if(!retry&&state.attempted)throw Error('Submission already attempted; reconcile before any retry');
  if(retry&&(!state.attempted||typeof authorizeRetry!=='function'))throw Error('Explicit same-transaction retry authorization required');
  if(typeof raw!=='string'||! /^(?:[a-f0-9]{2})+$/.test(raw)||raw.length>200000)throw Error('Invalid signed transaction bytes');
  const txid=engine.decodeTransaction(raw).txid;
  const bound=bindings.get(state);
  if(bound&&(bound.raw!==raw||bound.txid!==txid||bound.service!==base))throw Error('Signed transaction changed; retry prohibited');
  if(retry&&!bound)throw Error('No trusted exact-transaction retry binding; verify the saved receipt first');
  const binding=bound||Object.freeze({raw,txid,service:base});bindings.set(state,binding);submitting.add(state);
  try{
   const prior=await observe(raw);
   if(prior.state!=='NOT OBSERVED'){state.attempted=true;state.phase=prior.state;Object.assign(state,prior);return prior;}
   if(retry&&await authorizeRetry({txid,raw})!==true)throw Error('Same-transaction retry not authorized');
   if(typeof revalidate!=='function')throw Error('Fresh exact-transaction verification required');
   await revalidate();await tip();
   if(beforeSubmit!==undefined){if(typeof beforeSubmit!=='function')throw Error('Invalid final submission guard');if(beforeSubmit()!==true)throw Error('Final submission authorization required');}
   if(bindings.get(state)!==binding)throw Error('Submission binding changed');
   state.attempted=true;state.attempts=(state.attempts||0)+1;state.phase='SUBMISSION IN PROGRESS';state.state='SUBMISSION UNKNOWN';delete state.error;
   try{
    const returned=await transport('/tx',{raw});if(returned.trim()!==txid)throw Error('Unexpected submission TXID');state.phase='SUBMISSION ACCEPTED';
   }catch(e){
    state.error=diagnostic(e.message);state.phase=e instanceof ServiceHTTPError&&[400,422].includes(e.status)&&!known(e)?'SUBMISSION REJECTED':'SUBMISSION UNKNOWN';
    try{const found=await observe(raw);if(found.state!=='NOT OBSERVED'){state.phase=found.state;Object.assign(state,found);return found;}}catch{/* A failed observation cannot erase the original submission outcome. */}
    throw Error((state.phase==='SUBMISSION REJECTED'?'Broadcast explicitly rejected: ':'Submission outcome uncertain: ')+state.error+'. Exact signed receipt retained; do not resend automatically.');
   }
   try{const result=await observe(raw);Object.assign(state,result);if(result.state!=='NOT OBSERVED')state.phase=result.state;return result;}
   catch(e){state.observationError=diagnostic(e.message);throw Error('Submission accepted; current observation unavailable: '+state.observationError+'. Do not resend automatically.');}
  }catch(e){if(!state.attempted){state.phase='NOT SUBMITTED';state.preflightError=diagnostic(e.message);}throw e;}
  finally{submitting.delete(state);}
 }
 return {network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,url:base,request,tip,observe,async estimateFees(){await tip();return fetchFeeQuote({request,source:base});},submit:options=>send(options,false),retry:options=>send(options,true)};
}
