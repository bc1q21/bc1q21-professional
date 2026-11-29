import {resolve} from 'node:path';import {fileURLToPath} from 'node:url';
import {readPublicJSON,writePublicJSON} from './files.mjs';
import {recoveryNetwork,discoverAccounts,prepareSelection,verifyAndBroadcast} from './online.mjs';
async function main(){
 const [cmd,input,url,output,a,b]=process.argv.slice(2),network=recoveryNetwork(url);
 if(cmd==='discover'&&output&&!a)writePublicJSON(output,await discoverAccounts(readPublicJSON(input),network));
 else if(cmd==='prepare'&&output&&a!==undefined&&b!==undefined)writePublicJSON(output,await prepareSelection(readPublicJSON(input),Number(a),b.split(',').map(Number),network));
 else if(cmd==='broadcast'&&output==='APPROVE'&&!a){const result=await verifyAndBroadcast(readPublicJSON(input),network,{approve:true});console.log(JSON.stringify(result,null,2));}
 else if(cmd==='observe'&&!output)console.log(JSON.stringify(await network.observe(readPublicJSON(input).rawTransactionHex),null,2));
 else throw Error('Usage: online-cli.mjs discover PUBLIC_ACCOUNTS SERVICE NEW_INVENTORY | prepare INVENTORY SERVICE NEW_PROPOSAL ACCOUNT_INDEX RELEASE_INDICES | broadcast SIGNED_FILE SERVICE APPROVE | observe SIGNED_FILE SERVICE');
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error(e.message);process.exitCode=1;});
