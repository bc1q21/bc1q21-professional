// Validate untrusted API observations. This is consistency checking, not SPV consensus proof.
export const isHash=s=>typeof s==='string'&&/^[0-9a-f]{64}$/.test(s);
const integer=n=>Number.isSafeInteger(n)&&n>=0;
export function validateTip(t){
 if(!t||!isHash(t.hash)||!integer(t.height)||!integer(t.mediantime)||t.mediantime>0xffffffff)throw Error('Invalid chain tip evidence');
 if(t.timestamp!==undefined&&(!integer(t.timestamp)||t.mediantime>t.timestamp))throw Error('Inconsistent chain time');return t;
}
export function validateTransactionStatus(s,tip){
 if(!s||typeof s!=='object'||Array.isArray(s)||typeof s.confirmed!=='boolean')throw Error('Invalid transaction status; observation uncertain');
 if(s.confirmed){if(!isHash(s.block_hash)||!integer(s.block_height))throw Error('Invalid confirmation evidence');if(s.block_height>tip.height){const e=Error('Confirmation evidence unavailable: confirmation ahead of sampled tip');e.code='CONFIRMATION_AHEAD_OF_TIP';e.requiredHeight=s.block_height;e.sampledTip=tip;throw e;}
  if(s.block_time!==undefined&&!integer(s.block_time))throw Error('Invalid confirmation time');
 }else if(s.block_hash!==undefined||s.block_height!==undefined||s.block_time!==undefined)throw Error('Inconsistent unconfirmed status');
 return s;
}
export function validateBestChain(b,status){
 if(!b||b.in_best_chain!==true||(b.height!==undefined&&b.height!==status.block_height))throw Error('Funding reorganized or inconsistent best chain');
}
export function validateOutspend(rows,index){
 if(!Array.isArray(rows)||!integer(index)||!rows[index]||typeof rows[index].spent!=='boolean')throw Error('Missing or malformed outspend evidence');
 const s=rows[index];if(!s.spent&&(s.txid!==undefined||s.vin!==undefined||s.status!==undefined))throw Error('Inconsistent unspent evidence');
 if(s.txid!==undefined&&!isHash(s.txid))throw Error('Invalid spending transaction');
 if(s.vin!==undefined&&!integer(s.vin))throw Error('Invalid spending input');return s.spent;
}

export async function readServiceText(response,limit=2000000){
 const reader=response.body?.getReader?.();
 if(!reader){const text=await response.text();if(text.length>limit)throw Error('Oversize Bitcoin service response');return text;}
 const decoder=new TextDecoder('utf-8',{fatal:true});let count=0,text='';
 try{for(;;){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>limit)throw Error('Oversize Bitcoin service response');text+=decoder.decode(value,{stream:true});}return text+decoder.decode();}
 catch(error){try{await reader.cancel();}catch{}throw error;}finally{reader.releaseLock();}
}

// Restart the complete read once only when fresh same-service evidence proves
// that a new block overtook the sampled tip. Never relax confirmation checks.
// Public monitoring may opt in to advertised-tip404; nested reads share one allowance.
export async function stableChainRead(run,readTip,{retryState={remaining:1},retryTipBlock=false,onRetry=()=>{}}={}){
 if(!retryState||![0,1].includes(retryState.remaining))throw Error('Invalid stable-read retry allowance');
 try{return await run();}catch(error){
  const transientTip=retryTipBlock&&error.code==='TIP_BLOCK_UNAVAILABLE';
  if(!retryState.remaining||(!transientTip&&error.code!=='CONFIRMATION_AHEAD_OF_TIP'&&!/^Chain changed/.test(error.message)))throw error;
  retryState.remaining=0;
  if(!transientTip){const fresh=validateTip(await readTip());if(error.code==='CONFIRMATION_AHEAD_OF_TIP'&&(fresh.height<error.requiredHeight||fresh.hash===error.sampledTip.hash))throw error;}
  onRetry(error);
  return run();
 }
}
