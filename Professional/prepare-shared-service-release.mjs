import {MAINNET_SERVICE_APPROVAL} from './mainnet-service-policy.mjs';
// Preparation only. Reads immutable local Git objects; writes new review overlays.
import {readFileSync,mkdirSync,writeFileSync,existsSync,realpathSync} from 'node:fs';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {serviceSnapshot} from './shared-service-policy.mjs';
export const snapshotModule=s=>`// Generated from the exact reviewed Retail commit; candidate only, not approval.\nconst snapshot=${JSON.stringify(s,null,2)};\nObject.freeze(snapshot.source);\nexport const MAINNET_SERVICE_CANDIDATE=Object.freeze(snapshot);\nexport const MAINNET_SERVICE_APPROVAL=Object.freeze(${JSON.stringify(MAINNET_SERVICE_APPROVAL.configSha256===s.source.configSha256?MAINNET_SERVICE_APPROVAL:{approved:false,method:'owner-reported-wallet-history',date:'2026-11-29',configSha256:s.source.configSha256},null,2)});\n`;
export function prepareSharedContent({sourceCommit,sourceText,expectedConfigSha256,html}){
 const snapshot=serviceSnapshot({sourceCommit,sourceText,expectedConfigSha256});
 const tags=html.match(/<script\b[^>]*>/gi)||[];
 const matching=tags.filter(t=>t.includes('service-fee-address.js'));
 assert.equal(matching.length,1,'Expected one authoritative configuration script tag');
 // Match the existing complete, canonical tag. Do not confuse data-src or
 // data-integrity with actual attributes, or accept duplicate/browser-ambiguous attributes.
 assert.match(matching[0],/^<script type="text\/javascript" src="service-fee-address\.js" integrity="sha384-[A-Za-z0-9+/=]+" crossorigin="anonymous">$/,'Noncanonical service configuration script tag');
 assert.ok(!/<base\b/i.test(html),'Base URL changes require separate review');
 const sri='sha384-'+createHash('sha384').update(sourceText).digest('base64');
 const updated=html.replace(matching[0],matching[0].replace(/integrity="sha384-[A-Za-z0-9+/=]+"/,`integrity="${sri}"`));
 // No repository mutation, network, dependency installation, approval or deployment.
 return {snapshot,sri,files:{'retail/Frontend/index.html':updated,'professional/Professional/mainnet-service-policy.mjs':snapshotModule(snapshot)}};
}
export async function prepareSharedRelease({retailRepository,sourceCommit,expectedConfigSha256,outputDirectory}){
 assert.match(sourceCommit,/^[0-9a-f]{40}$/);
 const repo=realpathSync(retailRepository),out=resolve(outputDirectory);
 assert.ok(!existsSync(out),'Output must be a new directory');
 const parent=dirname(out);assert.equal(realpathSync(parent),parent,'Output parent must not contain symlinks');
 const applicationRoot=realpathSync(fileURLToPath(new URL('../',import.meta.url)));
 for(const root of [repo,applicationRoot])assert.ok(out!==root&&!out.startsWith(root+'/'),'Review output must be outside source repositories');
 const git=(...args)=>execFileSync('git',args,{cwd:repo,env:{...process.env,GIT_NO_REPLACE_OBJECTS:'1'},encoding:'utf8',maxBuffer:2*1024*1024});
 const origin=git('remote','get-url','origin').trim();
 assert.ok(['https://github.com/bc1q21/bc1q21.git','git@github.com:bc1q21/bc1q21.git'].includes(origin),'Wrong authoritative repository');
 assert.equal(git('rev-parse',sourceCommit+'^{commit}').trim(),sourceCommit);
 const sourcePath='Frontend/service-fee-address.js',htmlPath='Frontend/index.html';
 for(const path of [sourcePath,htmlPath])assert.match(git('ls-tree',sourceCommit,'--',path),/^100644 blob /,'Source must be a regular tracked file');
 const sourceText=git('show',sourceCommit+':'+sourcePath),html=git('show',sourceCommit+':'+htmlPath);
 const {snapshot,sri,files}=prepareSharedContent({sourceCommit,sourceText,expectedConfigSha256,html});
 const {prepareServiceBrowserArtifacts}=await import('./prepare-service-browser-artifacts.mjs');
 const generated=await prepareServiceBrowserArtifacts(snapshotModule(snapshot));
 for(const [path,body] of Object.entries(generated))files['professional/'+path]=body;
 const manifest={inputIntegrity:{retailHtmlSha256:createHash('sha256').update(html).digest('hex'),professionalFrozenManifestSha256:createHash('sha256').update(readFileSync(new URL('./test-support/frozen-source.json',import.meta.url))).digest('hex')},sourceCommit,configSha256:expectedConfigSha256,address:snapshot.address,scriptPubKeyHex:snapshot.scriptPubKeyHex,retailSri:sri,files:{}};
 for(const [name,body] of Object.entries(files))manifest.files[name]=createHash('sha256').update(body).digest('hex');
 mkdirSync(out,{recursive:false});
 for(const [name,body] of Object.entries(files)){const target=resolve(out,name);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,body,{flag:'wx'});}
 writeFileSync(resolve(out,'PREPARATION.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 return manifest;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 assert.equal(process.argv.length,6,'Usage: node prepare-shared-service-release.mjs RETAIL_CHECKOUT EXACT_COMMIT REVIEWED_CONFIG_SHA256 NEW_OUTPUT_DIRECTORY');
 console.log(JSON.stringify(await prepareSharedRelease({retailRepository:process.argv[2],sourceCommit:process.argv[3],expectedConfigSha256:process.argv[4],outputDirectory:process.argv[5]}),null,2));
}
