// Same-origin static screens share this one temporary RAM session.
const session=window.bc1q21CreatorSession={values:new Map(),workflow:{},revision:0};
// Private, single-use presentation return. Public draft/URL data alone cannot
// restore acceptance. This record never contains keys, signatures or wallet state.
(()=>{
 const planKey='bc1q21-professional-approved-plan-preview',draftKey='bc1q21-professional-public-planner-draft-v1';
 let record=null,requested=false,sourceDocument=null,readReview=null;
 const clear=()=>{record=null;requested=false;};
 const screen=path=>{try{const w=document.getElementById('creator-screen')?.contentWindow,u=new URL(path,location.href);return w?.location.origin===u.origin&&w.location.pathname===u.pathname;}catch{return false;}};
 const matches=()=>record&&session.values.get(planKey)===record.planJSON&&session.values.get(draftKey)===record.draftJSON;
 Object.defineProperty(session,'planReviewNavigation',{value:Object.freeze({
  bindReviewSource(read){
   const doc=document.getElementById('creator-screen')?.contentDocument;
   if(!screen('./retail-mirror/index.html')||!doc||doc===sourceDocument||typeof read!=='function')throw Error('Planner review source is already bound or unavailable.');
   sourceDocument=doc;readReview=read;
  },
  remember(){
   clear();
   if(!screen('./retail-mirror/index.html')||document.getElementById('creator-screen')?.contentDocument!==sourceDocument||!readReview)throw Error('No current planner review source.');
   const value=readReview();
   if(!screen('./retail-mirror/index.html')||!value||typeof value.planJSON!=='string'||typeof value.draftJSON!=='string'||
      session.values.get(planKey)!==value.planJSON||session.values.get(draftKey)!==value.draftJSON||
      value.disclaimer?.accepted!==true||!/^[0-9a-f]{64}$/.test(value.disclaimer.version)||typeof value.disclaimer.acceptanceText!=='string')throw Error('No accepted plan review to retain.');
   record=structuredClone(value);
  },
  requestReturn(){if(!screen('./funding-workspace.html')||!matches()){clear();return false;}requested=true;return true;},
  consume(){if(!screen('./retail-mirror/index.html')||!requested||!matches()){clear();return null;}const value=structuredClone(record);clear();return value;},
  clear
 })});
 window.addEventListener('pagehide',()=>{clear();sourceDocument=null;readReview=null;});
})();
window.addEventListener('pagehide',()=>{const s=window.bc1q21CreatorSession;s.planReviewNavigation.clear();s.values.clear();delete s.giftValuation;delete s.savedCreatorFiles;delete s.retainedGiftContext;s.workflow={};s.revision++;});
window.addEventListener('pageshow',event=>{if(event.persisted)document.getElementById('creator-screen').src='./index.html';});
