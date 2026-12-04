// Reject recognizable secret-bearing QR/file formats; never decode a seed or key.
// Classification happens AFTER capture, and cannot undo disclosure or erase JS heaps.
import {URDecoder} from '@ngraveio/bc-ur';
import cbor from 'cbor';
import {Buffer} from 'buffer';
const privateStructure=value=>{let visited=0;const inspect=v=>{if(++visited>8192)return false;if(typeof v==='string')return recognizablePrivateQr(v);if(v instanceof cbor.Tagged)return inspect(v.value);if(v instanceof Map){const key=v.get(3);if(Buffer.isBuffer(key)&&(v.get(1)===true||v.get(2)===true||key.length===33&&key[0]===0))return true;for(const[k,x]of v)if(inspect(k)||inspect(x))return true;}else if(Array.isArray(v))return v.some(inspect);return false;};return inspect(value);};
export const PRIVATE_QR_WARNING='Private recovery information may have been exposed to your computer. Do not continue using this wallet until you have assessed its security. Closing this page does not undo the exposure.';
export const privateQrError=()=>Object.assign(new Error(PRIVATE_QR_WARNING),{name:'PrivateQrExposureError'});
export function recognizablePrivateQr(text,bytes=null){
 const value=typeof text==='string'?text.trim():'';
 const urLines=value.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 if(urLines.length&&urLines.every(x=>/^ur:[a-z0-9-]+\/[a-z0-9/-]+$/i.test(x)))return urLines.some(x=>{if(/^ur:(?:crypto-(?:seed|bip39)|seed|bip39)\//i.test(x))return true;const parts=x.split('/');if(x.length<=8192&&parts.length===2&&/^ur:crypto-(account|hdkey)$/i.test(parts[0]))try{const bytes=URDecoder.decode(x).cbor;if(bytes.length<=100000)return cbor.decodeAllSync(bytes,{max_depth:16,preventDuplicateKeys:true}).some(privateStructure);}catch{}return false;});
 if(/ur:(?:crypto-(?:seed|bip39)|seed|bip39)\//i.test(value)||/(?:xprv|tprv|yprv|zprv|uprv|vprv)[1-9A-HJ-NP-Za-km-z]{60,}/.test(value))return true;
 if(/^(?:[a-z]{2,8}\s+){11}[a-z]{2,8}$/i.test(value)||/^(?:[a-z]{2,8}\s+){23}[a-z]{2,8}$/i.test(value))return true;
 if(/^(?:5[1-9A-HJ-NP-Za-km-z]{50}|[KL][1-9A-HJ-NP-Za-km-z]{51})$/.test(value)||/\((?:5[1-9A-HJ-NP-Za-km-z]{50}|[KL][1-9A-HJ-NP-Za-km-z]{51})\)/.test(value))return true;
 if(/^(?:\d{48}|\d{96})$/.test(value)&&value.match(/\d{4}/g).every(n=>Number(n)<2048))return true;
 if(!/^ur:/i.test(value)&&(/^(?:[a-f0-9]{32}|[a-f0-9]{64})$/i.test(value)||/^(?:[A-Za-z0-9+/]{22}==|[A-Za-z0-9+/]{43}=)$/.test(value)))return true;
 // CompactSeedQR is 16/32 raw entropy bytes. A conservative warning may also
 // classify other unsupported binary QR data of those sizes; never accept it.
 return !/^ur:/i.test(value)&&(bytes!=null&&[16,32].includes(bytes.length)||typeof text==='string'&&[16,32].includes(text.length)&&/[^\x20-\x7e]/.test(text));
}
export function rejectPrivateQr(text,bytes=null){if(recognizablePrivateQr(text,bytes))throw privateQrError();}
export function publicImportError(error){return error?.name==='PrivateQrExposureError'?privateQrError():Object.assign(new Error('Unsupported public account export. Select Export Xpub on Jade Plus; never Export Backup, SeedQR or CompactSeedQR.'),{code:['PUBLIC_ORIGIN_MISMATCH','PUBLIC_FINGERPRINT_MISMATCH','PUBLIC_NETWORK_MISMATCH'].includes(error?.code)?error.code:'PUBLIC_EXPORT_REJECTED'});}
