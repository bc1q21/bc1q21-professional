// Emergency OFFLINE Node program. No hosted seed-entry field; no manufacturer API.
import {resolve} from 'node:path';import {fileURLToPath} from 'node:url';
export async function disableNetworking(){
 const [net,tls,http,https,dgram,cp,mod]=await Promise.all(['node:net','node:tls','node:http','node:https','node:dgram','node:child_process','node:module'].map(x=>import(x)));
 const deny=()=>{throw Error('Emergency offline process prohibits network/child-process operations');};
 for(const m of [net.default,tls.default,http.default,https.default,dgram.default,cp.default])for(const key of ['connect','createConnection','request','get','createSocket','spawn','spawnSync','exec','execSync','execFile','execFileSync','fork'])if(typeof m[key]==='function')m[key]=deny;
 net.default.Socket.prototype.connect=deny;net.default.Server.prototype.listen=deny;globalThis.fetch=deny;mod.syncBuiltinESMExports();
}
async function hiddenLine(prompt){
 if(!process.stdin.isTTY||!process.stdin.setRawMode)throw Error('Use a local interactive offline terminal; never pass words through arguments, environment or files');
 let text='';process.stdin.setEncoding('utf8');process.stdin.setRawMode(true);
 return new Promise((resolve,reject)=>{const cleanup=()=>{process.stdin.off('data',data);process.stdin.setRawMode(false);process.stdin.pause();process.stdout.write('\n');};
 const data=chunk=>{for(const ch of chunk){if(ch==='\u0003'||ch==='\u0004'){cleanup();text='';reject(Error('Cancelled'));return;}if(ch==='\r'||ch==='\n'){cleanup();const line=text;text='';resolve(line);return;}if(ch==='\u007f'||ch==='\b')text=text.slice(0,-1);else if(/[a-zA-Z ]/.test(ch)&&text.length<256)text+=ch;}};process.stdin.on('data',data);process.stdin.resume();process.stdout.write(prompt);});
}
export async function main(){
 const [command,input,output]=process.argv.slice(2);
 if(!['account','sign'].includes(command)||(command==='account'&&(!input||output))||(command==='sign'&&(!input||!output)))throw Error('Usage: offline-cli.mjs account NEW_PUBLIC_FILE | sign PUBLIC_PROPOSAL NEW_SIGNED_FILE');
 await disableNetworking();
 const {OfflineGiftWallet}=await import('./offline-wallet.mjs'),{readPublicJSON,writePublicJSON}=await import('./files.mjs');
 process.stdout.write('Use a trusted physically offline machine. No additional BIP39 passphrase is supported.\n');
 let phrase=await hiddenLine('Enter the 12 English words (hidden): '),wallet;
 try{wallet=new OfflineGiftWallet(phrase.toLowerCase());phrase='';
  if(command==='account')writePublicJSON(input,wallet.publicAccounts());
  else {const proposal=readPublicJSON(input),{review}=wallet.reviewProposal(proposal);process.stdout.write(JSON.stringify(review,null,2)+'\n');const approval=await hiddenLine('Type SIGN to authorize exactly this payout and fee: ');if(approval!=='SIGN')throw Error('Cancelled');writePublicJSON(output,wallet.signProposal(proposal,r=>r.requestDigest===review.requestDigest));}
  process.stdout.write('Exported public/signed data only. Close this offline session and protect transfer media.\n');
 }finally{phrase='';wallet?.destroy();}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(()=>{console.error('Offline recovery stopped. Check input and offline environment. No secret values are printed.');process.exitCode=1;});
