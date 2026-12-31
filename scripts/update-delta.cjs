'use strict';
// node scripts/update-delta.cjs 0.13.0 0.14.0 [sourceDir] [targetDir] [outputDir] [--android-only]
// Only the smaller, verified .qpd files need to be uploaded as optional assets.
const fs=require('node:fs');
const path=require('node:path');
const crypto=require('node:crypto');
const release=require('../main/release');
const {applyDelta,hashFile,literal,headerBytes}=require('../main/updateDelta');
function hash(bytes){return crypto.createHash('sha256').update(bytes).digest();}
function makeDelta(old,next){
  const header=Buffer.alloc(headerBytes);
  header.write('QPD1');
  header.writeUInt32BE(next.length,4);
  header.writeUInt32BE(old.length,8);
  hash(old).copy(header,12);
  hash(next).copy(header,44);
  const output=[header];
  const emit=(offset,count)=>{
    const record=Buffer.allocUnsafe(8);
    record.writeUInt32BE(offset);
    record.writeUInt32BE(count,4);
    output.push(record);
  };
  const add=(start,end)=>{
    if(end<=start)return;
    emit(literal,end-start);
    output.push(next.subarray(start,end));
  };
  // A fixed index for the old package and a sliding cursor in the new one.
  // Extend matches back over unaligned ZIP headers and ahead over unchanged data.
  const table=new Int32Array(1<<20).fill(-1);
  const key=(buf,i)=>Math.imul(buf.readInt32LE(i)^buf.readInt32LE(i+12),0x9e3779b1)>>>12;
  for(let i=0;i+16<=old.length;i+=1024)table[key(old,i)]=i;
  let pos=0,i=0;
  while(i+16<=next.length){
    let at=table[key(next,i)];
    if(at<0||next[i]!==old[at]||next[i+1]!==old[at+1]||
       next.readInt32LE(i+4)!==old.readInt32LE(at+4)||
       next.readInt32LE(i)!==old.readInt32LE(at)||
       next.readInt32LE(i+8)!==old.readInt32LE(at+8)||
       next.readInt32LE(i+12)!==old.readInt32LE(at+12)){
      i++;
      continue;
    }
    while(i>pos&&at>0&&old[at-1]===next[i-1]){i--;at--;}
    let n=0;
    const max=Math.min(next.length-i,old.length-at);
    while(n<max&&next[i+n]===old[at+n])n++;
    if(n<32){i+=n;continue;}
    add(pos,i);
    emit(at,n);
    i+=n;
    pos=i;
    if(output.length>65536)throw Error('Too many ranges');
  }
  add(pos,next.length);
  return Buffer.concat(output);
}
function verified(dir,v){
  const bytes=fs.readFileSync(path.join(dir,'SHA256SUMS.txt'));
  const parsed=release.manifest(v,bytes);
  if(!crypto.verify('sha256',parsed.payload,release.publicKey(),fs.readFileSync(path.join(dir,'SHA256SUMS.txt.sig'))))
    throw Error('Invalid release signature');
  return parsed.hashes;
}
async function main(){
  const args=process.argv.slice(2);
  const android=args.at(-1)==='--android-only';
  if(android)args.pop();
  if(args.length>5||args.some(a=>a.startsWith('--')))throw Error('Unexpected delta arguments');
  const [from,to,src='dist/github-v'+from,dst='dist/github-v'+to,out=dst+'/deltas']=args;
  if(!release.newer(to,from))throw Error('Expected two ascending release numbers');
  const sources=verified(src,from),targets=verified(dst,to);
  fs.mkdirSync(out,{recursive:true});
  const report=[];
  for(const [name,digest] of Object.entries(targets)){
    if(android&&name!=='QPet-'+to+'-android.apk')continue;
    const previous=name.replace('QPet-'+to+'-','QPet-'+from+'-');
    const base=path.join(src,previous),full=path.join(dst,name);
    const patch=path.join(out,name+'.from-'+from+'.qpd');
    const target=patch+'.check-'+crypto.randomUUID();
    const start=performance.now();
    const delta=makeDelta(fs.readFileSync(base),fs.readFileSync(full));
    if(delta.toString('hex',12,44)!==sources[previous]||delta.toString('hex',44,76)!==digest)
      throw Error('Incorrect source or target: '+name);
    const size=fs.statSync(full).size;
    const publish=delta.length<0.8*size;
    fs.writeFileSync(patch,delta);
    const buildMs=Math.round(performance.now()-start);
    const merge=performance.now();
    try{
      await applyDelta(base,patch,target,{size,digest});
      const mergeMs=Math.round(performance.now()-merge);
      if(await hashFile(target)!==digest)throw Error('Reconstruction failed');
      const row={name,size,patch:delta.length,peakTemp:size+delta.length,retryFull:delta.length+size,
        savingPct:Number(((1-delta.length/size)*100).toFixed(2)),buildMs,mergeMs,publish,
        patchSHA256:hash(delta).toString('hex'),verified:digest};
      report.push(row);
      console.log(JSON.stringify(row));
    }finally{
      fs.rmSync(target,{force:true});
      if(!publish)fs.rmSync(patch,{force:true});
    }
  }
  if(android&&report.length!==1)throw Error('Missing Android release');
  const log=android?'android-from-'+from+'.json':'report.json';
  fs.writeFileSync(path.join(out,log),JSON.stringify({from,to,report},null,2)+'\n');
}
if(require.main===module)main().catch(error=>{console.error(error);process.exitCode=1;});
module.exports={makeDelta};
