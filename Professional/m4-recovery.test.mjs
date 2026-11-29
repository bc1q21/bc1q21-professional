// Offline synthetic qualification only; no real wallet, service or hardware records.
import test from 'node:test';import assert from 'node:assert/strict';
import {ACTIVE_NETWORK,ACTIVE_GENESIS} from './network-profiles.mjs';
import {discoverBeneficiary} from './beneficiary-browser-engine.mjs';
import {validateTip,validateTransactionStatus,validateOutspend,validateBestChain} from './bitcoin-service-evidence.mjs';
import {transactionNetwork} from './browser-transaction-network.mjs';
const hash=n=>n.toString(16).padStart(64,'0');
const tip={height:100,hash:hash(9000),mediantime:1900000000};
const row=(n,confirmed=true)=>({txid:hash(n),status:confirmed?{confirmed:true,block_height:99,block_hash:hash(8999)}:{confirmed:false}});
function discovery(pages){
 const calls=[],engine={verifyRecoveredFunding:()=>{},deriveRecoveryPublicKeys:(_,i)=>({discovery:{i}}),address:k=>'address'+k.i,keyScript:()=> '0014'+'01'.repeat(20),decodeTransaction:raw=>({txid:raw,outputs:[]})};
 let n=0;const network={network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,tip:async()=>tip,request:async path=>{calls.push(path);if(path.endsWith('/hex'))return path.split('/')[2];if(path.startsWith('/address/address1/'))return JSON.stringify(pages[Math.min(n++,pages.length-1)]);return '[]';}};
 let coverage;return {calls,args:{engine,network,account:{},match:async()=>({releases:[]}),onCoverage:c=>{coverage=c;}},coverage:()=>coverage};
}
test('mixed Esplora history over 25 rows uses only a confirmed cursor and reports excluded pending history',async()=>{
 const first=[...Array.from({length:10},(_,i)=>row(i+1,false)),...Array.from({length:25},(_,i)=>row(i+20))];
 const f=discovery([first,[row(100)]]);assert.deepEqual(await discoverBeneficiary(f.args),[]);
 assert(f.calls.includes('/address/address1/txs/chain/'+hash(44)));assert.equal(f.coverage().pendingTransactions,10);
 assert.equal(f.coverage().confirmedHistoryComplete,true);assert.equal(f.coverage().pendingHistoryComplete,false);
});
test('full confirmed pages require terminal evidence; duplicates, bad pages and exhausted bounds never return success',async()=>{
 const first=Array.from({length:25},(_,i)=>row(i+1));
 const valid=discovery([first,[]]);await discoverBeneficiary(valid.args);assert(valid.calls.some(x=>x.endsWith('/chain/'+hash(25))));
 for(const pages of [[first,[row(1)]],[[...first,row(26)]],[[row(1),row(1)]],[[{txid:hash(1),status:{}}]],[first,[row(30,false)]]]){
  const f=discovery(pages);await assert.rejects(discoverBeneficiary(f.args));assert.equal(f.coverage(),undefined);
 }
 let page=0;const f=discovery([[]]);f.args.network.request=async p=>p.endsWith('/hex')?p.split('/')[2]:JSON.stringify(Array.from({length:25},(_,i)=>row(++page)));
 await assert.rejects(discoverBeneficiary(f.args),/bound reached/);assert.equal(f.coverage(),undefined);
});
test('malformed and inconsistent provider evidence fails closed; MTP cannot be missing or invalid',()=>{
 for(const t of [{...tip,hash:'tip'},{...tip,height:-1},{...tip,mediantime:'1900000000'},{...tip,timestamp:1}])assert.throws(()=>validateTip(t));
 for(const s of [{},null,[],{confirmed:'false'},{confirmed:false,block_height:1},{confirmed:true,block_height:101,block_hash:hash(1)},{confirmed:true,block_height:99,block_hash:'bad'}])assert.throws(()=>validateTransactionStatus(s,tip));
 assert.throws(()=>validateOutspend([],0));assert.throws(()=>validateOutspend([{spent:0}],0));
 assert.throws(()=>validateBestChain({in_best_chain:true,height:98},{block_height:99}));
});
test('unknown transaction status cannot masquerade as mempool observation or trigger broadcast',async()=>{
 let posts=0;const fetcher=async(url,options)=>{if(options.method==='POST')posts++;const path=new URL(url).pathname;
 const body=path==='/block-height/0'?ACTIVE_GENESIS:path==='/blocks/tip/hash'?tip.hash:path==='/block/'+tip.hash?JSON.stringify({...tip,id:tip.hash}):'{}';return {ok:true,status:200,text:async()=>body};};
 const net=transactionNetwork({url:'https://synthetic.invalid',engine:{GENESIS:ACTIVE_GENESIS,decodeTransaction:()=>({txid:hash(1)})},applicationOrigin:'http://127.0.0.1:8766',fetcher});
 await assert.rejects(net.observe('synthetic'),/uncertain/);await assert.rejects(net.submit({raw:'synthetic',state:{},revalidate:async()=>{}}));assert.equal(posts,0);
});
test('legacy Regtest minimal history obtains status explicitly rather than inventing confirmation',async()=>{
 const f=discovery([[{txid:hash(1)}]]),request=f.args.network.request;
 f.args.network.request=async p=>p.endsWith('/status')?JSON.stringify(row(1).status):request(p);
 await discoverBeneficiary(f.args);assert.equal(f.coverage().confirmedHistoryComplete,true);
});
test('bounded response streaming and contradictory unspent evidence fail safely',async()=>{
 const {readServiceText}=await import('./bitcoin-service-evidence.mjs');
 assert.equal(await readServiceText(new Response('valid'),8),'valid');
 await assert.rejects(readServiceText(new Response('x'.repeat(20)),8),/Oversize/);
 assert.throws(()=>validateOutspend([{spent:false,txid:hash(1)}],0),/Inconsistent/);
});
test('valid uneconomical funds remain verifiable without constructing a dust claim',async()=>{
 const bitcoin=(await import('bitcoinjs-lib')).default,E=await import('./lifecycle/public-model.mjs');
 const {deriveRecoveryPublicKeys}=await import('./independent-recovery-profile.mjs');
 const {PUBLIC_SYNTHETIC_ACCOUNT:a}=await import('./fixtures/public-synthetic-wallet.mjs');
 const account={accountXpub:a.xpub,accountPath:a.origin,masterFingerprintHex:a.fingerprint},key=deriveRecoveryPublicKeys(account,1).recipient[0];
 const date='2030-01-02',locktime=Date.parse(date+'T00:00:00Z')/1000;
 const redeem=bitcoin.script.compile([bitcoin.script.number.encode(locktime),bitcoin.opcodes.OP_CHECKLOCKTIMEVERIFY,bitcoin.opcodes.OP_DROP,Buffer.from(key.publicKeyHex,'hex'),bitcoin.opcodes.OP_CHECKSIG]);
 const script=bitcoin.payments.p2sh({redeem:{output:redeem},network:bitcoin.networks.regtest}).output;
 const parent=new bitcoin.Transaction();parent.addInput(Buffer.alloc(32,13),0);parent.addOutput(script,546);
 const release={network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,vout:0,date,locktime,key,valueSats:546,redeemScriptHex:redeem.toString('hex'),scriptPubKeyHex:script.toString('hex')};
 const args={network:ACTIVE_NETWORK,genesis:ACTIVE_GENESIS,creatorTxid:parent.getId(),creatorRawHex:parent.toHex(),releases:[release]};
 assert.equal(E.verifyRecoveredFunding(args).releaseCount,1);
 assert.throws(()=>E.prepareRecoveredClaim({...args,destinationScriptHex:E.keyScript(deriveRecoveryPublicKeys(account,1).destination),rate:2}),/dust/);
});
