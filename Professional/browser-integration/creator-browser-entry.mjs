import {PRIVATE_QR_WARNING} from '../qr-import-safety.mjs';
import {currentServiceRecord,currentServiceDestination} from '../service-destination.mjs';
import {ACTIVE_NETWORK_PROFILE,activeBitcoinNetwork} from '../network-profiles.mjs';
import {accountFromPublicFrames,accountIdentity,accountProofChallenge,verifyAccountProof,assembleCustomerWallet,approvedServiceKey,assembleGiftWallet,verifyGiftWallet,giftReceivingDetails,acknowledgeGiftAddress,requireGiftAddressAcknowledgement} from '../creator-wallet-setup.mjs';
import {CREATOR_SERVICE_POLICY} from '../creator-service-policy.mjs';
import {publicAccountReceiver,accountFromPublicFile} from '../public-account-camera.mjs';
// Browser-only creator engine. No coordinator, SQLite, private filesystem or RPC.
import {Buffer} from 'buffer';
import bitcoin from 'bitcoinjs-lib';
import QRCode from 'qrcode';
import {verifySavedCreator,restoreSavedCreator} from '../saved-creator-verification.mjs';
import {giftScripts,prepareBetaCreation,betaFundingQuote,validateRecovery,recoveryManifest,prepareRecoveredClaim,verifyRecoveredFunding,finalizeRecoveredClaim,GENESIS,digest,canonical,keyScript} from '../lifecycle/public-model.mjs';
import {deriveRecoveryPublicKeys,giftAccessURL,inspectGiftAccess,inspectRedemptionTransaction} from '../independent-recovery-profile.mjs';
import {verifyWalletRegistration} from '../lifecycle/public-wallet-registration.mjs';
import {verifyJadeRequest,verifyLifecycleJadeReturn,readJadeSignedPayload} from '../lifecycle/jade-signed-return.mjs';
import {finalizeVerifiedCreatorRegtestTransaction} from '../verify-signed-funded-distribution.mjs';
import {makeCryptoPsbtFrames} from '../crypto-psbt-frames.mjs';
import {createJadeSignedCameraReceiver} from '../recipient-jade-signed-camera.browser.mjs';
globalThis.bc1q21CreatorEngine={privateQrWarning:PRIVATE_QR_WARNING,assembleGiftWallet,verifyGiftWallet,giftReceivingDetails,acknowledgeGiftAddress,requireGiftAddressAcknowledgement,networkProfile:ACTIVE_NETWORK_PROFILE,accountFromPublicFrames,accountIdentity,accountProofChallenge,verifyAccountProof,publicAccountReceiver,accountFromPublicFile,
 servicePolicy:CREATOR_SERVICE_POLICY,checkServicePolicy:()=>currentServiceDestination(),
 verifyServiceWallet(wallet){const expected=currentServiceRecord();if(canonical(wallet.service)!==canonical(expected))throw Error('Service destination differs from approved build policy');},
 assembleCustomerWallet(options){return assembleCustomerWallet({...options,policy:CREATOR_SERVICE_POLICY});},
 inspectRedemptionTransaction,
 restoreSavedCreator,
 inspectSavedCreatorFiles({signed,recovery}){validateRecovery(recovery,recovery.digest);const psbt=bitcoin.Psbt.fromBase64(signed.signedPsbtBase64),first=psbt.txInputs[0];if(!first)throw Error('Signed inputs missing');return verifySavedCreator({signed,recovery,expectedFundingAddress:this.address(recovery.wallet.creator),expectedFundingTxid:Buffer.from(first.hash).reverse().toString('hex')});},
 inspectWalletGift(raw,registration,plan){const tx=bitcoin.Transaction.fromHex(raw),gifts=giftScripts(plan,registration.wallet),matches=gifts.every((g,i)=>tx.outs[i]?.value===g.valueSats&&tx.outs[i]?.script.toString('hex')===g.scriptPubKeyHex),marker=tx.outs.some(o=>o.value===546&&o.script.toString('hex')===keyScript(deriveRecoveryPublicKeys(registration.account,1).discovery));if(!matches&&!(marker&&tx.outs.some(o=>/^a914[0-9a-f]{40}87$/.test(o.script.toString('hex')))))return null;return {txid:tx.getId(),matchesPlan:matches,url:matches?giftAccessURL(raw,gifts.map((g,vout)=>({...g,vout}))):null};},
 signedPayload:payload=>readJadeSignedPayload(Buffer.from(payload)),
prepareBetaCreation,betaFundingQuote,validateRecovery,recoveryManifest,prepareRecoveredClaim,verifyRecoveredFunding,finalizeRecoveredClaim,GENESIS,digest,canonical,keyScript,deriveRecoveryPublicKeys,giftAccessURL,inspectGiftAccess,verifyWalletRegistration,verifyJadeRequest,verifyLifecycleJadeReturn,createJadeSignedCameraReceiver,
 verifySignedBase64(request,signed){return verifyLifecycleJadeReturn({request,independentRequestDigest:request.requestDigest,signedPsbtBase64:signed});},
 fundingParentDetails(raw){const tx=bitcoin.Transaction.fromHex(raw);return {txid:tx.getId(),virtualSize:tx.virtualSize(),coinbase:tx.isCoinbase(),inputs:tx.ins.map(i=>({txid:Buffer.from(i.hash).reverse().toString('hex'),vout:i.index,segwit:i.witness.length>0}))};},
 decodeTransaction(raw){const tx=bitcoin.Transaction.fromHex(raw);return {txid:tx.getId(),outputs:tx.outs.map(o=>({valueSats:o.value,scriptPubKeyHex:o.script.toString('hex')}))};},
 scriptAddress:hex=>bitcoin.address.fromOutputScript(Buffer.from(hex,'hex'),activeBitcoinNetwork(bitcoin)),
 address:key=>bitcoin.payments.p2wpkh({pubkey:Buffer.from(key.publicKeyHex,'hex'),network:activeBitcoinNetwork(bitcoin)}).address,
 drawAddress:(canvas,address)=>QRCode.toCanvas(canvas,address,{width:address.length>500?640:240,margin:2}),
 async unsignedQr(request){return this.psbtQr(request.unsigned.unsignedPsbtBase64);},
 async psbtQr(base64){const frames=makeCryptoPsbtFrames(Buffer.from(base64,'base64'),{fragmentLength:120,frameCount:128,completeLoop:true});return {frames,images:await Promise.all(frames.map(frame=>QRCode.toDataURL(frame,{width:360,margin:2,errorCorrectionLevel:'L'})))};},
 verifyReturn(request,payload){const signed=readJadeSignedPayload(Buffer.from(payload));const receipt=verifyLifecycleJadeReturn({request,independentRequestDigest:request.requestDigest,signedPsbtBase64:signed});const finalized=finalizeVerifiedCreatorRegtestTransaction(request.unsigned,signed);return {receipt,signedPsbtBase64:signed,rawTransactionHex:finalized.rawTransactionHex};},
};
