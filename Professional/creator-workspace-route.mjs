// Retire the old, non-deployed recipient lab route without starting creator signing.
if(location.hash.startsWith('#recipient-claim-')){
 location.replace('./recipient-gift-specific-prototype.html');
}else await import('./creator-browser-jade.mjs');
