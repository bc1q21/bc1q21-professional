// Bounded, RAM-only public reads. This module has no signing or POST capability.
export class OperationCancelled extends Error {constructor(message='Operation cancelled'){super(message);this.name='AbortError';}}
class MonitorDeadlineReached extends Error {}
export function readOperation({current=()=>true,maxRequests=250,initialRequests=maxRequests,timeoutMs=120000,fetcher=globalThis.fetch,now=Date.now,deadlineError=new Error('Read-only operation time budget exhausted')}={}){
 const controller=new AbortController(),deadline=now()+timeoutMs;let requests=0,closed=false,allowance=Math.min(maxRequests,initialRequests);
 const check=()=>{if(controller.signal.aborted)throw controller.signal.reason instanceof Error?controller.signal.reason:new OperationCancelled();if(closed||!current())throw new OperationCancelled();if(now()>=deadline)throw deadlineError;};
 const timer=setTimeout(()=>controller.abort(deadlineError),timeoutMs);
 const cancel=()=>{closed=true;controller.abort();clearTimeout(timer);};
 const read=async(url,options={})=>{check();if((options.method||'GET').toUpperCase()!=='GET')throw Error('Background operations permit GET only');if(++requests>allowance){const e=Error('Read-only request budget exhausted');controller.abort(e);throw e;}
  const signal=options.signal?AbortSignal.any([controller.signal,options.signal]):controller.signal;
  const response=await new Promise((resolve,reject)=>{const abort=()=>{const error=signal.reason instanceof Error?signal.reason:new OperationCancelled();controller.abort(error);reject(error);};signal.addEventListener('abort',abort,{once:true});if(signal.aborted){abort();return;}Promise.resolve().then(()=>{check();return fetcher(url,{...options,method:'GET',signal});}).then(resolve,reject).finally(()=>signal.removeEventListener('abort',abort));});
  // Known HTTP failures retain failure treatment even at the monitoring deadline.
  if(deadlineError instanceof MonitorDeadlineReached&&response.ok===false&&now()>=deadline&&!closed&&current())throw Error('Read-only verification HTTP '+response.status+' at monitoring deadline');
  check();
  if(response.status===429){const value=response.headers.get('retry-after'),seconds=/^\d+$/.test(value||'')?Number(value):Math.ceil((Date.parse(value)-now())/1000);const e=Error('Selected service rate limited the request');e.retryAfterMs=Number.isFinite(seconds)?Math.max(1000,seconds*1000):30000;controller.abort(e);throw e;}
  return response;
 };
 return {check,fetch:read,cancel,signal:controller.signal,allowWork(count){check();if(!Number.isSafeInteger(count)||count<0)throw Error("Invalid work budget");allowance=Math.min(maxRequests,allowance+count);},get requests(){return requests;}};
}
export function boundedMonitor({run,current=()=>true,onError=()=>{},onStop=()=>{},interval=30000,duration=600000,maxRequests=250,initialRequests=maxRequests,timeoutMs=120000,fetcher,now=Date.now,visible=()=>!globalThis.document?.hidden,listen=true,classifyMonitorDeadline=false}={}){
 const deadline=now()+duration;let timer=null,active=null,stopped=false,failures=0,requests=0,inFlight=null,iteration=0;
 function stop(reason){if(stopped)return;stopped=true;clearTimeout(timer);active?.cancel();if(listen)globalThis.document?.removeEventListener('visibilitychange',visibility);onStop(reason);}
 async function tick(){if(stopped)return;if(inFlight)return inFlight;if(!current())return stop('Context changed');if(now()>=deadline||requests>=maxRequests)return stop('Read-only monitoring budget exhausted; use Retry to resume');if(!visible())return;
  // Strict inequality leaves equal deadlines as independent operation timeouts.
  const remaining=deadline-now(),monitorExpiry=classifyMonitorDeadline&&remaining<timeoutMs?new MonitorDeadlineReached('Public monitoring deadline reached'):null;
  active=readOperation({current:()=>!stopped&&current(),maxRequests:maxRequests-requests,initialRequests,timeoutMs:Math.min(timeoutMs,remaining),fetcher,now,...(monitorExpiry?{deadlineError:monitorExpiry}:{})});const op=active;let delay=typeof interval==='function'?interval(iteration++):interval;
  inFlight=(async()=>{try{const done=await run(op);op.check();failures=0;if(done)stop('Complete');}catch(e){if(stopped)return;if(monitorExpiry&&e===monitorExpiry){stop(current()?'Read-only monitoring budget exhausted; use Retry to resume':'Context changed');return;}if(e.name==='AbortError'){if(!visible())return;stop('Context changed');return;}failures++;onError(e);delay=Math.max([5000,15000,30000][Math.min(failures-1,2)],e.retryAfterMs||0);if(failures>=3||now()+delay>=deadline||/genesis|network|mismatch|Invalid|budget exhausted|changed/i.test(e.message))stop('Read-only monitoring paused; use Retry after resolving the reported error');}finally{requests+=op.requests;op.cancel();active=null;inFlight=null;if(!stopped&&visible())timer=setTimeout(tick,delay);}})();return inFlight;
 }
 function visibility(){clearTimeout(timer);if(!visible())active?.cancel();else if(inFlight)inFlight.finally(()=>{if(!stopped)void tick();});else void tick();}
 if(listen)globalThis.document?.addEventListener('visibilitychange',visibility);
 // Queue initial work after the caller has stored the cancellation handle.
 timer=setTimeout(tick,0);return {stop,checkNow:()=>{clearTimeout(timer);return tick();},get stopped(){return stopped;},get requests(){return requests;}};
}
export function matchInWorker(data,{signal,WorkerClass=globalThis.Worker,timeoutMs=180000}={}){
 return new Promise((resolve,reject)=>{if(signal?.aborted)return reject(new OperationCancelled());const worker=new WorkerClass('./browser-integration/beneficiary-discovery.worker.js');let settled=false;
  const finish=(error,result)=>{if(settled)return;settled=true;clearTimeout(timer);signal?.removeEventListener('abort',abort);worker.terminate();error?reject(error):resolve(result);};
  const abort=()=>finish(new OperationCancelled());const timer=setTimeout(()=>finish(Error('Local discovery time budget exhausted; retry discovery')),timeoutMs);
  signal?.addEventListener('abort',abort,{once:true});worker.onmessage=e=>e.data.error?finish(Error(e.data.error)):finish(null,e.data.result);worker.onerror=e=>finish(Error(e.message));try{worker.postMessage(data);}catch(e){finish(e);}
 });
}
export function claimAllSnapshot(rows,txid){const selected=rows.filter(r=>r.txid===txid&&r.unspent===true&&r.mature===true);if(!selected.length)throw Error('No available releases in this gift');return selected.map(r=>r.id);}

// A post-payment read scope shares one provider budget/cooldown with optional history.
// It never submits, changes provider, caches UTXO evidence or resets itself on failure.
export function providerReadBudget({url,maxRequests=250,cooldown={until:0},fetcher=globalThis.fetch,now=Date.now}={}){
 let requests=0;
 return {url,get requests(){return requests;},get retryAt(){return cooldown.until;},fetch:async(target,options={})=>{
  if(typeof target!=='string'||!target.startsWith(url+'/')||(options.method||'GET').toUpperCase()!=='GET')throw Error('Provider read scope permits selected-service GET only');
  if(options.signal?.aborted)throw options.signal.reason||new OperationCancelled();
  if(now()<cooldown.until){const e=Error('Selected service updates paused by rate limit');e.retryAfterMs=cooldown.until-now();throw e;}
  if(requests>=maxRequests)throw Error('Shared payment read budget exhausted');requests++;
  const response=await fetcher(target,{...options,method:'GET'});
  if(response.status===429){const raw=response.headers.get('retry-after'),delay=/^\d+$/.test(raw||'')?Number(raw)*1000:Date.parse(raw)-now();cooldown.until=Math.max(cooldown.until,now()+Math.max(1000,Number.isFinite(delay)&&delay>0?delay:30000));}
  return response;
 }};
}
