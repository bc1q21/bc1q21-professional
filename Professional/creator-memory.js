// Temporary RAM only. This is not Web Storage and never serializes to a URL.
(()=>{
 if(window.parent===window&&location.pathname.endsWith('jade-signing-workspace.html')&&location.hash.startsWith('#recipient-claim-'))return;
 if(window.parent===window){location.replace(new URL('./creator.html',document.currentScript.src).href);return;}
 const session=window.parent.bc1q21CreatorSession;
 if(!session)throw Error('Start the creator wizard at creator.html');
 window.addEventListener('pageshow',event=>{if(event.persisted)location.reload();});
 // Each new iframe must own the public workflow graph in its own realm.
 // Strict verification compares prototypes as well as fields. Retaining objects
 // from the departed iframe makes unchanged acknowledgements fail that check.
 // Clone, never reconstruct or approve: all binding/expiry fields remain intact;
 // unsupported state throws before the application receives a session.
 session.workflow=structuredClone(session.workflow);
 if(session.giftValuation)session.giftValuation=structuredClone(session.giftValuation);
 if(session.savedCreatorFiles)session.savedCreatorFiles=structuredClone(session.savedCreatorFiles);
 if(session.retainedGiftContext)session.retainedGiftContext=structuredClone(session.retainedGiftContext);
 const retainPublicContext=()=>{const w=session.workflow,r=w.registration;if(r?.account&&!w.verified)session.retainedGiftContext=structuredClone({account:r.account,network:r.wallet.network,genesis:r.wallet.genesis,serviceURL:w.serviceURL||w.funding?.url});};
 window.bc1q21BrowserCreator=true;
 window.creatorSession=session;
 window.creatorMemory={
  get length(){return session.values.size;},key:i=>Array.from(session.values.keys())[i]??null,
  getItem:key=>session.values.get(key)??null,
  setItem(key,value){if(key==='bc1q21-professional-approved-plan-preview'&&session.values.get(key)!==String(value)){retainPublicContext();session.revision++;session.workflow={};if(session.savedCreatorFiles&&JSON.stringify(session.savedCreatorFiles.recovery.plan)!==String(value))delete session.savedCreatorFiles;}session.values.set(key,String(value));},
  removeItem(key){if(key==='bc1q21-professional-approved-plan-preview'&&session.values.has(key)){retainPublicContext();session.revision++;session.workflow={};delete session.savedCreatorFiles;}session.values.delete(key);},
 };
})();
