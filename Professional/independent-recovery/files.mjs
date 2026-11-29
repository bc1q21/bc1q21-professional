import {openSync,closeSync,fstatSync,readFileSync,writeFileSync,constants} from 'node:fs';
export function readPublicJSON(path){
 const fd=openSync(path,constants.O_RDONLY|(constants.O_NOFOLLOW||0)|(constants.O_NONBLOCK||0));
 try{const s=fstatSync(fd);if(!s.isFile()||s.size>2000000)throw Error('Expected bounded regular public JSON file');
 // Read from the checked descriptor, not a second path lookup. Bound growth as well.
 const bytes=Buffer.alloc(2000001);let length=0;
 // readFileSync would permit an unbounded file growth race.
 for(;;){const n=readSyncBounded(fd,bytes,length);if(!n)break;length+=n;if(length>2000000)throw Error('Public JSON exceeds bound');}
 return JSON.parse(bytes.subarray(0,length).toString('utf8'));
 }finally{closeSync(fd);}
}
import {readSync} from 'node:fs';
function readSyncBounded(fd,bytes,length){return readSync(fd,bytes,length,bytes.length-length,null);}
export function writePublicJSON(path,data){writeFileSync(path,JSON.stringify(data,null,2)+'\n',{flag:'wx',mode:0o600});}
