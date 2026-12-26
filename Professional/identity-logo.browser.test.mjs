// Synthetic images only. No transaction, wallet, real service or private fixture.
import test,{before,after} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {resolve,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {chromium} from 'playwright';

const root=fileURLToPath(new URL('.',import.meta.url));
const profileKey='bc1q21-professional-profile-draft';
const small='data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
const smallFile={name:'logo.png',mimeType:'image/png',buffer:Buffer.from(small.split(',')[1],'base64')};
let browser,server,origin;
before(async()=>{
 const map=await readFile(new URL('../infrastructure/nginx/professional-csp-map.conf',import.meta.url),'utf8');
 const policies=new Map([...map.matchAll(/^\s*"([^"]+)"\s+"([^"]+)";$/gm)].map(m=>[m[1],m[2]]));
 server=http.createServer(async(req,res)=>{
  try{
   const uri=new URL(req.url,'http://local').pathname,path=resolve(root,'.'+uri);
   if(!path.startsWith(root))throw Error('path');
   const body=await readFile(path);
   res.writeHead(200,{...(policies.has(uri)?{'Content-Security-Policy':policies.get(uri)}:{}),'Content-Type':({'.js':'application/javascript','.mjs':'application/javascript','.html':'text/html','.css':'text/css','.png':'image/png','.pdf':'application/pdf'})[extname(path)]||'application/octet-stream'});
   res.end(body);
  }catch{res.writeHead(404);res.end();}
 });
 await new Promise(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({executablePath:process.env.BC1Q21_TEST_CHROMIUM||'/usr/bin/chromium',headless:true,args:['--no-sandbox']});
});
after(async()=>{await browser?.close();if(server)await new Promise(r=>server.close(r));});
async function setup(viewport){
 const context=await browser.newContext({viewport,hasTouch:viewport.width<900}),page=await context.newPage(),requests=[],errors=[],csp=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(/violates the following Content Security Policy|Refused to execute inline script/.test(m.text()))csp.push(m.text());});
 await page.route('**/*',r=>{const req=r.request();requests.push({url:req.url(),method:req.method()});return req.url().startsWith(origin+'/')?r.continue():r.abort();});
 await page.goto(origin+'/creator.html');
 const frame=page.frameLocator('#creator-screen');await frame.locator('#continue').waitFor();await page.waitForLoadState('networkidle');
 return {context,page,frame,requests,close:async()=>{await context.close();assert.deepEqual(errors,[]);assert.deepEqual(csp,[]);assert(requests.every(r=>r.method==='GET'));}};
}
async function profile(s){return s.page.evaluate(key=>JSON.parse(bc1q21CreatorSession.values.get(key)||'null'),profileKey);}
async function ready(s){
 const f=s.frame;await f.locator('#logoStatus').filter({hasText:/Logo (resized and )?ready/}).waitFor();
 await f.locator('#logoPreview').evaluate(i=>i.decode());assert(await f.locator('#logoPreview').evaluate(i=>!i.hidden&&i.complete&&i.naturalWidth>0));
 const d=await profile(s);assert.equal(await f.locator('#logoPreview').getAttribute('src'),d.logoData);
 assert(Buffer.from(d.logoData.split(',')[1],'base64').length<=250000);
 assert.equal(await s.page.evaluate(()=>localStorage.length+sessionStorage.length),0);
 return d.logoData;
}
async function planLogo(s,logo){
 await s.frame.locator('#continue').click();await s.frame.locator('#planner-startup[hidden]').waitFor({state:'attached'});
 const img=s.frame.locator('#professional-wizard-brand-logo');
 if(logo){assert.equal(await img.getAttribute('src'),logo);await img.evaluate(i=>i.decode());assert(await img.evaluate(i=>!i.hidden&&i.complete&&i.naturalWidth>0));}
 else assert(await img.isHidden());
}
async function imageFile(s,format,width,height){
 const data=await s.page.evaluate(({format,width,height})=>{
  const c=document.createElement('canvas');c.width=width;c.height=height;
  const ctx=c.getContext('2d'),pixels=ctx.createImageData(width,height);
  let seed=987654321;
  for(let i=0;i<pixels.data.length;i+=4){seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;pixels.data[i]=seed&255;pixels.data[i+1]=(seed>>>8)&255;pixels.data[i+2]=(seed>>>16)&255;pixels.data[i+3]=format==='image/png'?(i%12?255:0):255;}
  ctx.putImageData(pixels,0,0);return c.toDataURL(format,.95).split(',')[1];
 },{format,width,height});
 const buffer=Buffer.from(data,'base64');assert(buffer.length>250000);
 return {name:format==='image/jpeg'?'photo.jpg':format==='image/webp'?'photo.webp':'photo.png',mimeType:format,buffer};
}
for(const [format,width,height,viewport] of [['image/jpeg',1600,1200,{width:375,height:812}],['image/png',900,1200,{width:812,height:375}],['image/webp',1200,900,{width:375,height:812}],['image/jpeg',1600,1200,{width:1280,height:900}]]){
 test('large '+format+' logo is resized and retained at '+viewport.width,{timeout:60000},async()=>{
  const s=await setup(viewport);try{
   await s.frame.locator('#business').fill('Synthetic Practice');
   const count=s.requests.length;await s.frame.locator('#logo').setInputFiles(await imageFile(s,format,width,height));
   const data=await ready(s);assert(data.startsWith('data:'+(format==='image/webp'?'image/png':format)+';base64,'));
   assert.equal(s.requests.length,count,'Logo processing must not make network requests');
   const dims=await s.frame.locator('#logoPreview').evaluate(i=>[i.naturalWidth,i.naturalHeight]);
   assert(Math.max(...dims)<=1024);assert(Math.abs(dims[0]/dims[1]-width/height)<.02);
   await planLogo(s,data);assert.match(await s.frame.locator('#professional-advisor-details').innerText(),/Synthetic Practice/);
  }finally{await s.close();}
 });
}
test('small desktop logo stays byte-identical in the planner',async()=>{
 const s=await setup({width:1280,height:900});try{
  await s.frame.locator('#business').fill('Synthetic Practice');
  await s.frame.locator('#logo').setInputFiles(smallFile);assert.equal(await ready(s),small);await planLogo(s,small);
 }finally{await s.close();}
});
test('remove restores intentional no-logo branding',async()=>{
 const s=await setup({width:1280,height:900});try{
  await s.frame.locator('#business').fill('Synthetic Practice');
  await s.frame.locator('#logo').setInputFiles(smallFile);assert.equal(await ready(s),small);
  await s.frame.locator('#removeLogo').click();assert(await s.frame.locator('#logoPreview').isHidden());
  assert.equal((await profile(s)).logoData,'');await planLogo(s,null);
 }finally{await s.close();}
});
test('unreadable and unsupported images cannot silently advance; valid replacement clears the error',async()=>{
 const s=await setup({width:375,height:812});try{
  const f=s.frame;await f.locator('#business').fill('Synthetic Practice');
  for(const invalid of [{name:'broken.jpg',mimeType:'image/jpeg',buffer:Buffer.from('not an image')},{name:'photo.heic',mimeType:'image/heic',buffer:Buffer.from('unsupported')}]) {
   await f.locator('#logo').setInputFiles(invalid);
   await f.locator('#logo[aria-invalid=true]').waitFor();await f.locator('#contact').fill('Synthetic Contact');
   assert(await f.locator('#logoStatus').isVisible());await f.locator('#continue').click();
   assert(await f.locator('#logo').isVisible());assert.equal((await profile(s)).logoData,'');
  }
  await f.locator('#logo').setInputFiles(smallFile);assert.equal(await ready(s),small);
  assert.equal(await f.locator('#logo').getAttribute('aria-invalid'),null);
  await planLogo(s,small);
 }finally{await s.close();}
});
test('pending image blocks Continue, and a late previous read cannot replace the latest logo',async()=>{
 const s=await setup({width:375,height:812});try{
  const f=s.frame;await f.locator('#business').fill('Synthetic Practice');
  await f.locator('#logo').evaluate(()=>{
   const read=FileReader.prototype.readAsDataURL;
   FileReader.prototype.readAsDataURL=function(file){if(file.name==='held.png'){window.releaseLogo=()=>read.call(this,file);return;}return read.call(this,file);};
  });
  await f.locator('#logo').setInputFiles({...smallFile,name:'held.png'});
  assert(await f.locator('#continue').isDisabled());
  await f.locator('#removeLogo').click();assert(await f.locator('#continue').isEnabled());
  await f.locator('#logo').evaluate(()=>window.releaseLogo());
  await f.locator('#logo').setInputFiles(smallFile);assert.equal(await ready(s),small);
  await planLogo(s,small);
 }finally{await s.close();}
});
test('empty details still use the existing standard branding',async()=>{
 const s=await setup({width:375,height:812});try{
  await s.frame.locator('#continue').click();await s.frame.locator('#planner-startup[hidden]').waitFor({state:'attached'});
  assert.match(await s.frame.locator('#professional-wizard-brand-logo').getAttribute('src'),/professional-logo\.png/);
 }finally{await s.close();}
});
