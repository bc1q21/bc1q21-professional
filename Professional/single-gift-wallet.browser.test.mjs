// Real local browser controls with synthetic public exports. A checked device
// acknowledgement here is simulated user input, NOT physical Jade qualification.
import test,{before,after} from 'node:test';import assert from 'node:assert/strict';
import http from 'node:http';import {readFile} from 'node:fs/promises';import {resolve,extname} from 'node:path';import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';import cbor from 'cbor';import bs58check from 'bs58check';import {UR,UREncoder} from '@ngraveio/bc-ur';
import {PUBLIC_SYNTHETIC_ACCOUNT} from './fixtures/public-synthetic-wallet.mjs';import {createPublicPlan,PLAN_KEY} from './public-date-planner.mjs';import {GENESIS} from './lifecycle/public-model.mjs';
const root=fileURLToPath(new URL('.',import.meta.url)),plan=createPublicPlan({btc:'0.00030000',count:3,period:'monthly',start:'2030-01-02'});
function frames(fp=Number.parseInt(PUBLIC_SYNTHETIC_ACCOUNT.fingerprint,16)){
 const raw=Buffer.from(bs58check.decode(PUBLIC_SYNTHETIC_ACCOUNT.xpub));
 const node=new Map([[2,false],[3,raw.subarray(45,78)],[4,raw.subarray(13,45)],[5,new cbor.Tagged(305,new Map([[1,0],[2,0]]))],[6,new cbor.Tagged(304,new Map([[1,[84,true,0,true,0,true]],[2,fp],[3,3]]))]]);
 return new UREncoder(new UR(cbor.encode(new Map([[1,fp],[2,[new cbor.Tagged(308,new cbor.Tagged(404,new cbor.Tagged(303,node)))]]])),'crypto-account'),100).encodeWhole().join('\n');
}
let server,browser,origin;
before(async()=>{
 server=http.createServer(async(req,res)=>{try{const path=resolve(root,'.'+new URL(req.url,'http://local').pathname);if(!path.startsWith(root))throw Error('path');const body=await readFile(path);res.writeHead(200,{'Content-Type':({'.html':'text/html','.mjs':'application/javascript','.js':'application/javascript','.css':'text/css','.png':'image/png','.pdf':'application/pdf'})[extname(path)]||'application/octet-stream'});res.end(body);}catch{res.writeHead(404);res.end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:process.env.BC1Q21_TEST_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
});
after(async()=>{await browser?.close();await new Promise(r=>server?.close(r));});
async function session(){
 const context=await browser.newContext(),page=await context.newPage(),errors=[],external=[];context.setDefaultTimeout(10000);page.on('pageerror',e=>errors.push(e.message));
 await page.route('**/*',route=>{const u=route.request().url();if(u.startsWith(origin+'/'))return route.continue();if(u.startsWith('https://m3-service.invalid/')){
  const p=new URL(u).pathname;return route.fulfill({status:200,contentType:'application/json',headers:{'Access-Control-Allow-Origin':'*'},body:p.endsWith('/block-height/0')?GENESIS:p.endsWith('/blocks/tip/hash')?'aa'.repeat(32):p.includes('/address/')?'[]':JSON.stringify({id:'aa'.repeat(32),height:1})});
 }external.push(u);return route.abort();});
 await page.goto(origin+'/creator.html');await page.evaluate(({key,plan})=>window.bc1q21CreatorSession.values.set(key,JSON.stringify(plan)),{key:PLAN_KEY,plan});
 await page.locator('#creator-screen').evaluate(f=>f.src='./funding-workspace.html');const f=await page.locator('#creator-screen').contentFrame();
 await f.locator('#customer-tasks').waitFor();await f.locator('#independent-service').evaluate(e=>e.closest('details').open=true);await f.locator('#independent-service').fill('https://m3-service.invalid');
 async function connection(){const task=await f.locator('#customer-tasks').getAttribute('data-current-task');if(task==='funding')await f.locator('#gift-funding-back').click();if(task==='funding'||task==='address')await f.locator('#gift-address-back').click();}
 async function importAccount(text=frames()){await connection();
  await f.locator('#public-account-file').setInputFiles({name:'public-account.txt',mimeType:'text/plain',buffer:Buffer.from(text)});
  await f.locator('#gift-address-ack:not([disabled])').waitFor({state:'attached'});
 }
 async function acknowledge(){await f.locator('#gift-address-ack').check();await f.locator('#gift-address-continue:not([disabled])').waitFor();await f.locator('#gift-address-continue').click();}
 async function withdraw(){await f.locator('#gift-funding-back').click();await f.locator('#gift-address-ack').uncheck();}
 async function finish(){assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.equal(await page.evaluate(()=>localStorage.length+sessionStorage.length),0);await context.close();}
 return {context,page,f,importAccount,acknowledge,withdraw,connection,finish};
}
test('single gift intake displays accurate public status and requires explicit hardware-address acknowledgement',async()=>{
 const s=await session();try{
  assert.equal(await s.f.locator('#wallet-owner,#same-beneficiary-wallet,#prepare-local-wallet-proof,#authorize-wallet-proof').count(),0);
  assert(await s.f.locator('#construct-unsigned').isDisabled());await s.importAccount();
  assert.match(await s.f.locator('#wallet-account-summary').textContent(),/public export alone does not prove possession/);
  assert.equal(await s.f.locator('#gift-address-ack').isChecked(),false);assert(await s.f.locator('#copy-test-funding-address').isDisabled());
  // Enabling a button in DOM cannot bypass actual registration/address guards.
  await s.f.locator('#construct-unsigned').evaluate(b=>{b.disabled=false;b.click();});
  assert.match(await s.f.locator('#coordinator-plan-status').innerText(),/check its address on Jade/);assert(await s.f.locator('#handoff-jade').isDisabled());
  await s.acknowledge();assert(await s.f.locator('#construct-unsigned').isVisible());assert.equal(await s.f.locator('#construct-unsigned').isDisabled(),false);
  assert.match(await s.f.locator('#gift-address-status').textContent(),/procedural acknowledgement/);
  await s.f.locator('#construct-unsigned').click();await s.f.locator('#coordinator-plan-status').filter({hasText:'Select 1–20 confirmed'}).waitFor();
  assert(await s.f.locator('#handoff-jade').isDisabled());
  await s.withdraw();assert(await s.f.locator('#construct-unsigned').isDisabled());assert(await s.f.locator('#copy-test-funding-address').isDisabled());
 }finally{await s.finish();}
});
test('camera stop, same export and invalid export preserve gift account and address acknowledgement',async()=>{
 const s=await session();try{
  await s.importAccount();await s.acknowledge();const original=await s.f.locator('#wallet-account-summary').textContent();
  await s.connection();await s.f.locator('#public-wallet-camera-start').click();await s.f.locator('#public-wallet-camera-stop').click();assert(await s.f.locator('#gift-address-ack').isChecked());
  await s.importAccount();assert(await s.f.locator('#gift-address-ack').isChecked());
  await s.connection();await s.f.locator('#public-account-file').setInputFiles({name:'bad.txt',mimeType:'text/plain',buffer:Buffer.from('not a public export')});
  await s.f.locator('#public-wallet-camera-status').filter({hasText:'rejected'}).waitFor();assert.equal(await s.f.locator('#wallet-account-summary').textContent(),original);assert(await s.f.locator('#gift-address-ack').isChecked());
  await s.page.evaluate(()=>{window.bc1q21CreatorSession.workflow.funding={synthetic:true};window.bc1q21CreatorSession.workflow.prepared={synthetic:true};window.bc1q21CreatorSession.workflow.verified={synthetic:true};});
  await s.f.locator('#independent-service').evaluate(e=>e.closest('details').open=true);await s.f.locator('#independent-service').fill('https://m3-service.invalid/changed');assert(await s.f.locator('#gift-address-ack').isChecked());
  assert.equal(await s.page.evaluate(()=>['funding','prepared','verified'].some(k=>k in window.bc1q21CreatorSession.workflow)),false);assert(await s.f.locator('#handoff-jade').isDisabled());
 }finally{await s.finish();}
});
test('account substitution after acknowledgement fails before funding lookup; accepted replacement resets approvals',async()=>{
 const s=await session();try{
  await s.importAccount();await s.acknowledge();
  await s.page.evaluate(()=>window.bc1q21CreatorSession.workflow.registration.wallet.recipient[0].path="m/84'/0'/0'/1/23");
  await s.f.locator('#construct-unsigned').click();assert.match(await s.f.locator('#coordinator-plan-status').innerText(),/Gift account or derived wallet changed/);
  s.page.on('dialog',d=>d.accept());await s.importAccount(frames(0x12345678));await s.f.locator('#wallet-account-summary').filter({hasText:'12345678'}).waitFor();assert.equal(await s.f.locator('#gift-address-ack').isChecked(),false);assert(await s.f.locator('#copy-test-funding-address').isDisabled());
 }finally{await s.finish();}
});
