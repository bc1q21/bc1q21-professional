// Public-account QR transport only. Stopping never changes imported wallet state.
import jsQR from 'jsqr';
import {rejectPrivateQr,publicImportError} from './qr-import-safety.mjs';
import {accountFromPublicFrames} from './creator-wallet-setup.mjs';
export function publicAccountReceiver({video,canvas,onAccount,onStatus}){
 let stream=null,generation=0,frames=new Set();
 const stop=()=>{
  generation++;if(stream)for(const t of stream.getTracks()){try{t.stop();}catch{}}stream=null;video.srcObject=null;
  canvas.width=0;canvas.height=0;frames.clear();
 };
 const accept=(text,binary=null)=>{
  try{rejectPrivateQr(text,binary);
   if(typeof text!=='string'||text.length>8192||!/^ur:crypto-(account|hdkey)\/[a-z0-9/-]+$/i.test(text))throw Error('Unsupported QR');
   frames.add(text.toLowerCase());if(frames.size>512)throw Error('Too many frames');
   try{const account=accountFromPublicFrames([...frames].join('\n'));stop();onAccount(account);}catch(e){if(e.message!=='Incomplete public export')throw e;onStatus('Reading public Export Xpub: '+frames.size+' frames');}
  }catch(e){const error=publicImportError(e);stop();onStatus(error.name==='PrivateQrExposureError'?error.message:'Public export rejected: '+error.message);throw error;}
 };
 const start=async()=>{
  stop();const token=generation;let acquired=null;
  try{
   if(!navigator.mediaDevices?.getUserMedia)throw Error('Camera requires a secure browser context');
   acquired=await navigator.mediaDevices.getUserMedia({video:true,audio:false});
   if(token!==generation){for(const t of acquired.getTracks())t.stop();return;}
   stream=acquired;for(const track of stream.getTracks())track.addEventListener?.('ended',()=>{if(token===generation){stop();onStatus('Camera interrupted by browser or device. Click Scan again; wallet and request retained.');}},{once:true});video.srcObject=stream;await video.play();
   if(token!==generation){for(const t of acquired.getTracks())t.stop();return;}
   const tick=()=>{if(token!==generation)return;
    try{if(video.readyState>=2&&video.videoWidth){if(video.videoWidth>4096||video.videoHeight>4096)throw Error('Camera dimensions exceed limit');canvas.width=video.videoWidth;canvas.height=video.videoHeight;const c=canvas.getContext('2d',{willReadFrequently:true});if(!c)throw Error('Camera canvas unavailable');c.drawImage(video,0,0);const pixels=c.getImageData(0,0,canvas.width,canvas.height);let qr;try{qr=jsQR(pixels.data,canvas.width,canvas.height,{inversionAttempts:'attemptBoth'});if(qr)accept(qr.data,qr.binaryData);}finally{pixels.data.fill(0);qr?.binaryData?.fill(0);if(canvas.width&&canvas.height)c.clearRect(0,0,canvas.width,canvas.height);}}}
    catch(e){if(token!==generation)return;stop();onStatus('Public export rejected: '+e.message+'. Imported wallet and identity request retained.');}
    if(token===generation)setTimeout(tick,120);
   };tick();
  }catch(e){if(acquired)for(const t of acquired.getTracks()){try{t.stop();}catch{}}if(token!==generation)return;stop();throw e;}
 };
 window.addEventListener('pagehide',stop);
 return {start,stop,accept,get active(){return stream!==null;}};
}

// PNG-only file decoding: bound allocation before asking the browser to decode.
export async function accountFromPublicFile(file){
 if(!file||!Number.isSafeInteger(file.size)||file.size<1||file.size>1048576)throw Error('Choose a public account PNG image (up to 1 MiB)');
 if(/\.txt$/i.test(file.name)){if(file.size>500000)throw Error('Public frame file too large');const bytes=new Uint8Array(await file.arrayBuffer());try{const text=new TextDecoder().decode(bytes);rejectPrivateQr(text,bytes);return accountFromPublicFrames(text);}finally{bytes.fill(0);}}
 if(!/\.png$/i.test(file.name))throw Error('Use a PNG public account QR image, or scan the animated export with the computer camera');
 const bytes=new Uint8Array(await file.arrayBuffer());
 if(bytes.length<33||[137,80,78,71,13,10,26,10].some((v,i)=>bytes[i]!==v)||String.fromCharCode(...bytes.slice(12,16))!=='IHDR')throw Error('Invalid PNG image');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),width=view.getUint32(16),height=view.getUint32(20);
 if(!width||!height||width>4096||height>4096||width*height>4000000)throw Error('Public QR image dimensions exceed limit');
 let image;const canvas=document.createElement('canvas');
 try{
  image=await createImageBitmap(new Blob([bytes],{type:'image/png'}));
  if(image.width!==width||image.height!==height)throw Error('Image dimensions changed');
  canvas.width=width;canvas.height=height;const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)throw Error('Image decoder unavailable');
  context.drawImage(image,0,0);const pixels=context.getImageData(0,0,width,height);let qr;
  try{qr=jsQR(pixels.data,width,height,{inversionAttempts:'attemptBoth'});if(qr)rejectPrivateQr(qr.data,qr.binaryData);if(!qr||!/^ur:crypto-(account|hdkey)\/[a-z0-9/-]+$/i.test(qr.data)||qr.data.length>8192)throw Error('Unsupported QR');return accountFromPublicFrames(qr.data);}catch(e){throw publicImportError(e);}finally{pixels.data.fill(0);qr?.binaryData?.fill(0);}
 }finally{bytes.fill(0);image?.close();canvas.width=0;canvas.height=0;}
}
