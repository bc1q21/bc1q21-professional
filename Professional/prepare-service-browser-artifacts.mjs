// Pure release preparation: esbuild write:false; no in-place bundle writes.
import assert from 'node:assert/strict';
import {build} from 'esbuild';
import {polyfillNode} from 'esbuild-plugin-polyfill-node';
import {fileURLToPath} from 'node:url';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const base=fileURLToPath(new URL('./browser-integration/',import.meta.url));
const hash=x=>createHash('sha256').update(x).digest('hex');
export function verifyPreparationGuards(guards,read){
 assert.ok(guards&&Object.keys(guards).length>0,'Missing source guards');
 for(const [path,expected] of Object.entries(guards)){
  assert.ok(/^Professional\//.test(path)&&!path.split('/').includes('..'),'Invalid guard path');
  assert.match(expected,/^[0-9a-f]{64}$/);
  assert.equal(hash(read(path)),expected,'Unreviewed preparation input: '+path);
 }
}
export async function prepareServiceBrowserArtifacts(snapshotText){
 const inputGuards=JSON.parse(readFileSync(new URL('./test-support/frozen-source.json',import.meta.url)));
 verifyPreparationGuards(inputGuards,path=>readFileSync(new URL('../'+path,import.meta.url)));

 const aliases=Object.fromEntries(['bitcoinjs-lib','@noble/hashes/sha256','@noble/curves/secp256k1','jsqr','@ngraveio/bc-ur'].map(n=>[n,fileURLToPath(import.meta.resolve(n))]));
 const files={};
 for(const [entry,out] of [['browser-verifier-entry.mjs','professional-verifier.bundle.js'],['creator-browser-entry.mjs','creator-browser.bundle.js'],['../beneficiary-discovery.worker.mjs','beneficiary-discovery.worker.js']]){
  const result=await build({absWorkingDir:base,entryPoints:[entry],outfile:out,bundle:true,write:false,platform:'browser',format:'iife',target:'es2022',nodePaths:[base+'node_modules'],alias:aliases,plugins:[{name:'reviewed-service-snapshot',setup(b){b.onLoad({filter:/[/\\]mainnet-service-policy\.mjs$/},()=>({contents:snapshotText,loader:'js',resolveDir:fileURLToPath(new URL('./',import.meta.url))}));}},polyfillNode()]});
  files['Professional/browser-integration/'+out]=result.outputFiles[0].contents;
 }
 const notices=JSON.parse(readFileSync(new URL('./third-party-notices/runtime-notice-sources.json',import.meta.url)));
 for(const item of notices.bundledArtifacts)if(files[item.path])item.sha256=hash(files[item.path]);
 files['Professional/third-party-notices/runtime-notice-sources.json']=JSON.stringify(notices,null,2)+'\n';
 const guards=JSON.parse(readFileSync(new URL('./test-support/frozen-source.json',import.meta.url)));
 for(const [path,body] of Object.entries(files))if(Object.hasOwn(guards,path))guards[path]=hash(body);
 guards['Professional/mainnet-service-policy.mjs']=hash(snapshotText);
 files['Professional/test-support/frozen-source.json']=JSON.stringify(guards,null,2)+'\n';
 return files;
}
