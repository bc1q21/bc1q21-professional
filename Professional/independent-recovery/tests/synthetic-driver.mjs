// PUBLIC disposable mnemonic vector only. NEVER fund or use with real Bitcoin.
import {OfflineGiftWallet} from '../offline-wallet.mjs';
import {createPublicPlan} from '../../public-date-planner.mjs';
import {deriveRecoveryPublicKeys} from '../../independent-recovery-profile.mjs';
import {giftScripts,keyAddress,GENESIS} from '../../lifecycle/public-model.mjs';
import {CREATOR_SERVICE_POLICY} from '../../creator-service-policy.mjs';
let input='';for await(const chunk of process.stdin)input+=chunk;const args=JSON.parse(input||'{}');
const phrase=Array(11).fill('abandon').concat('about').join(' '),wallet=new OfflineGiftWallet(phrase);
try{
 if(args.mode==='account')console.log(JSON.stringify(wallet.publicAccounts()));
 else if(args.mode==='sign')console.log(JSON.stringify(wallet.signProposal(args.proposal,()=>true)));
 else if(args.mode==='template'){
  const account=wallet.publicAccounts().accounts[0],keys=deriveRecoveryPublicKeys(account,1),plan=createPublicPlan({btc:'0.00300000',count:3,period:'monthly',start:args.start});
  const publicWallet={format:'professional-regtest-public-wallet-v1',network:'regtest',genesis:GENESIS,creator:keys.funding,change:keys.destination,recipient:keys.recipient.slice(0,3),service:CREATOR_SERVICE_POLICY.key};
  const releases=giftScripts(plan,publicWallet),outputs=Object.fromEntries(releases.map(r=>[r.address,r.valueSats]));outputs[keyAddress(keys.discovery)]=546;outputs[keyAddress(CREATOR_SERVICE_POLICY.key)]=1500;
  console.log(JSON.stringify({outputs,releases:releases.map(r=>({locktime:r.locktime,valueSats:r.valueSats}))}));
 }else throw Error('Synthetic driver mode required');
}finally{wallet.destroy();}
