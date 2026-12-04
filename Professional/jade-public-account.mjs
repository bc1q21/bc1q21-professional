// Strict public-only Jade account decoder. No signing, storage or secret derivation.
import {strict as assert} from 'assert';
import {Buffer} from 'buffer';
import {URDecoder,UREncoder,UR} from '@ngraveio/bc-ur';
import cbor from 'cbor';
import {secp256k1} from '@noble/curves/secp256k1';
import {rejectPrivateQr,recognizablePrivateQr,privateQrError,publicImportError} from './qr-import-safety.mjs';
const uint=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const exact=(m,allowed,required=allowed)=>{assert.ok(m instanceof Map&&[...m.keys()].every(k=>allowed.includes(k))&&required.every(k=>m.has(k)),'Unsupported public structure');return m;};
const tagged=(v,tag)=>{assert.ok(v instanceof cbor.Tagged&&v.tag===tag,'Unsupported public descriptor');return v.value;};
const decode=bytes=>{const values=cbor.decodeAllSync(Buffer.from(bytes),{max_depth:16,preventDuplicateKeys:true});assert.equal(values.length,1,'Unexpected trailing CBOR');return values[0];};
const inspectPrivate=v=>{let visited=0;const inspect=x=>{assert.ok(++visited<=8192);if(typeof x==='string'&&recognizablePrivateQr(x))throw privateQrError();if(x instanceof cbor.Tagged)inspect(x.value);else if(x instanceof Map){if((x.get(1)===true||x.get(2)===true)&&Buffer.isBuffer(x.get(3)))throw privateQrError();for(const[k,value]of x){inspect(k);inspect(value);}}else if(Array.isArray(x))x.forEach(inspect);};inspect(v);};
const headers=new Set(['# TEF PUBLIC ACCOUNT EXPORT ONLY','# Contains public keys; keep private to this test. Never a seed backup.']);
export function decodeJadeRegtestAccount(text,{expectedAccountPath="m/84'/1'/0'"}={}){
 try{
  assert.ok(expectedAccountPath===null||["m/84'/0'/0'","m/84'/1'/0'"].includes(expectedAccountPath));
  assert.ok(typeof text==='string'&&text.length<=4195328);
  const lines=text.split(/\r?\n/).map(x=>x.trim()).filter(Boolean),frames=[];
  for(const line of lines){if(headers.has(line))continue;rejectPrivateQr(line.replace(/^#\s*/,''));assert.ok(!line.startsWith('#'),'Unsupported header');frames.push(line.toLowerCase());}
  assert.ok(frames.length>=1&&frames.length<=512);let identity=null;const parts=[];
  for(const frame of frames){
   assert.ok(frame.length<=8192&&/^ur:crypto-(account|hdkey)\/[a-z0-9/-]+$/.test(frame));const path=frame.split('/'),type=path[0].slice(3);let meta;
   if(path.length===2){const body=URDecoder.decodeBody(type,path[1]).cbor;assert.ok(body.length<=100000);inspectPrivate(decode(body));meta={type,single:true,body};}
   else{assert.equal(path.length,3);const seq=path[1].match(/^([1-9]\d*)-([1-9]\d*)$/);assert.ok(seq&&uint(Number(seq[1]))&&Number(seq[2])<=512);const part=decode(URDecoder.decodeBody(type,path[2]).cbor);assert.ok(Array.isArray(part)&&part.length===5);const[n,count,length,checksum,data]=part;assert.ok(n===Number(seq[1])&&count===Number(seq[2])&&uint(length)&&length>0&&length<=100000&&uint(checksum)&&Buffer.isBuffer(data)&&data.length===Math.ceil(length/count));meta={type,single:false,length,count,checksum,dataLength:data.length,seq:n};}
   const key=meta.single?meta.type+':'+Buffer.from(meta.body).toString('hex'):[meta.type,meta.length,meta.count,meta.checksum,meta.dataLength].join(':');assert.ok(identity===null||identity===key,'Mixed public exports');identity=key;parts.push(meta);
  }
  const decoder=new URDecoder();for(const frame of frames){if(!decoder.isComplete())decoder.receivePart(frame);}
  if(!decoder.isComplete())throw Object.assign(new Error('Incomplete public export'),{name:'IncompletePublicExportError'});
  assert.ok(decoder.isSuccess());const ur=decoder.resultUR();assert.ok(ur.cbor.length<=100000);
  // Verify EVERY multipart frame, including redundancy after completion, belongs
  // to the decoded message. Matching fountain headers alone are not sufficient.
  for(let i=0;i<frames.length;i++)if(!parts[i].single){const p=parts[i],encoder=new UREncoder(new UR(Buffer.from(ur.cbor),p.type),p.dataLength,p.seq-1,p.dataLength);assert.equal(encoder.nextPart().toLowerCase(),frames[i],'Inconsistent public frame');}
  const decoded=decode(ur.cbor);inspectPrivate(decoded);let rootFingerprint=null,descriptor;
  if(ur.type==='crypto-account'){exact(decoded,[1,2]);rootFingerprint=decoded.get(1);assert.ok(uint(rootFingerprint));const list=decoded.get(2);assert.ok(Array.isArray(list)&&list.length===1);let output=list[0];if(output instanceof cbor.Tagged&&output.tag===308)output=output.value;descriptor=tagged(tagged(output,404),303);}else descriptor=decoded instanceof cbor.Tagged&&decoded.tag===303?decoded.value:decoded;
  const node=exact(descriptor,[1,2,3,4,5,6,8],[3,4,6]);
  if(node.get(2)===true)throw privateQrError();
  if(node.has(1))assert.equal(node.get(1),false,'Master export prohibited');if(node.has(2))assert.equal(node.get(2),false,'Private flag malformed');if(node.has(8))assert.ok(uint(node.get(8)));
  const pub=node.get(3),chain=node.get(4);if(Buffer.isBuffer(pub)&&pub.length===33&&pub[0]===0)throw privateQrError();
  assert.ok(Buffer.isBuffer(pub)&&pub.length===33&&[2,3].includes(pub[0])&&Buffer.isBuffer(chain)&&chain.length===32);secp256k1.ProjectivePoint.fromHex(pub);
  const origin=exact(tagged(node.get(6),304),[1,2,3]),path=origin.get(1),fp=origin.get(2),depth=origin.get(3);
  assert.ok(Array.isArray(path)&&[0,1].includes(path[2]));const coinType=path[2],actualAccountPath="m/84'/"+coinType+"'/0'";
  assert.deepEqual(path,[84,true,coinType,true,0,true]);if(expectedAccountPath!==null&&actualAccountPath!==expectedAccountPath)throw Object.assign(new Error('Origin mismatch'),{code:'PUBLIC_ORIGIN_MISMATCH'});assert.equal(depth,3);assert.ok(uint(fp));if(rootFingerprint!==null&&rootFingerprint!==fp)throw Object.assign(new Error('Fingerprint mismatch'),{code:'PUBLIC_FINGERPRINT_MISMATCH'});
  if(node.has(5)){const use=exact(tagged(node.get(5),305),[1,2],[2]);if(use.has(1))assert.equal(use.get(1),0);if(use.get(2)!==coinType)throw Object.assign(new Error('Network metadata mismatch'),{code:'PUBLIC_NETWORK_MISMATCH'});}
  return {format:'professional-jade-public-account-v1',accountPath:actualAccountPath,publicKeyHex:pub.toString('hex'),chainCodeHex:chain.toString('hex'),masterFingerprintHex:fp.toString(16).padStart(8,'0')};
 }catch(e){if(e?.name==='IncompletePublicExportError')throw new Error('Incomplete public export');throw publicImportError(e);}
}
