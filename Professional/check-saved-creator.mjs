// Owner-operated READ-ONLY check. No POST, signing, secret input or file writes.
import{readFileSync,statSync}from'node:fs';import assert from'node:assert/strict';
import{pathToFileURL}from'node:url';
import{verifySavedCreator}from'./saved-creator-verification.mjs';
import{ACTIVE_GENESIS}from'./network-profiles.mjs';
import{validateTip,validateTransactionStatus,validateBestChain,validateOutspend,readServiceText}from'./bitcoin-service-evidence.mjs';
export async function checkSavedInputs(checked,{service,fetcher=fetch}){
 const u=new URL(service);assert(u.protocol==='https:'&&!u.username&&!u.password&&!u.search&&!u.hash,'Use an explicitly selected credential-free HTTPS service');const base=u.href.replace(/\/$/,'');
 async function get(path,json=false,optional=false){const r=await fetcher(base+path,{method:'GET',credentials:'omit',redirect:'error',referrerPolicy:'no-referrer',cache:'no-store',signal:AbortSignal.timeout(20000)});if(optional&&r.status===404)return null;if(!r.ok)throw Error('Read-only verification unavailable: HTTP '+r.status);const s=await readServiceText(r);return json?JSON.parse(s):s.trim();}
 assert.equal(await get('/block-height/0'),ACTIVE_GENESIS);const hash=await get('/blocks/tip/hash'),tip=await get('/block/'+hash,true);validateTip({...tip,hash});assert.equal(tip.id,hash);
 const bitcoin=(await import('bitcoinjs-lib')).default;
 const statusText=await get('/tx/'+checked.summary.txid+'/status',false,true),raw=await get('/tx/'+checked.summary.txid+'/hex',false,true);
 let existing='NOT OBSERVED';
 if(statusText!==null){const s=validateTransactionStatus(JSON.parse(statusText),tip);if(raw===null)assert(!s.confirmed,'Confirmed transaction bytes unavailable; stop');else{assert.equal(raw,checked.raw,'Existing transaction bytes differ');if(s.confirmed)validateBestChain(await get('/block/'+s.block_hash+'/status',true),s);existing=s.confirmed?'CONFIRMED':'MEMPOOL OBSERVED';}}
 else assert(raw===null,'Transaction bytes exist but status is unavailable; stop');
 if(existing!=='NOT OBSERVED'){assert.equal(await get('/blocks/tip/hash'),hash);return {...checked.summary,existingTransaction:existing,currentInputsChecked:false,submissionNeeded:false,observedAt:new Date().toISOString(),broadcast:false};}

 for(const i of checked.inputs){const tx=bitcoin.Transaction.fromHex(await get('/tx/'+i.txid+'/hex'));assert.equal(tx.getId(),i.txid);const o=tx.outs[i.vout];assert(o);assert.equal(o.value,i.valueSats);assert.equal(o.script.toString('hex'),i.scriptPubKeyHex);const s=validateTransactionStatus(await get('/tx/'+i.txid+'/status',true),{height:tip.height});assert.equal(s.confirmed,true);validateBestChain(await get('/block/'+s.block_hash+'/status',true),s);assert.equal(validateOutspend(await get('/tx/'+i.txid+'/outspends',true),i.vout),false,'Original input is spent; stop and reconcile');}
 assert.equal(await get('/blocks/tip/hash'),hash,'Chain changed; repeat the read-only check');return {...checked.summary,existingTransaction:existing,currentInputsChecked:true,height:tip.height,observedAt:new Date().toISOString(),broadcast:false};
}
async function main(){
 try{const args=process.argv.slice(2);assert(args.length===4||args.length===5,'Usage: node --experimental-loader=./Professional/recovery-proof/dependency-loader.mjs Professional/check-saved-creator.mjs SIGNED.json RECOVERY.json EXPECTED_FUNDING_ADDRESS EXPECTED_FUNDING_TXID [EXPLICIT_HTTPS_SERVICE]');
 const read=p=>{assert(statSync(p).isFile()&&statSync(p).size<=2000000,'Invalid public transaction file');return JSON.parse(readFileSync(p,'utf8'));};
 const checked=verifySavedCreator({signed:read(args[0]),recovery:read(args[1]),expectedFundingAddress:args[2],expectedFundingTxid:args[3]});console.log(JSON.stringify(args[4]?await checkSavedInputs(checked,{service:args[4]}):checked.summary,null,2));
 }catch(e){console.error('STOP: '+String(e.message).split('\n')[0].replace(/[a-f0-9]{64,}/gi,'[transaction data]').slice(0,200));process.exitCode=1;}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)void main();
