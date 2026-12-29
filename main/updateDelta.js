'use strict';
// QPD1 is a bounded stream of literal bytes and copy ranges from one old
// official package. No paths, executable instructions or decompression.
// Never use a patch as an authority. The final file must match SHA256SUMS.
const fs=require('node:fs');
const {createHash}=require('node:crypto');
const headerBytes=76;
const literal=0xffffffff;
function insist(ok){if(!ok)throw Error('Invalid delta');}
async function hashFile(filename,signal){
  const hash=createHash('sha256');
  for await(const data of fs.createReadStream(filename,{signal}))hash.update(data);
  return hash.digest('hex');
}
async function applyDelta(source,patch,destination,file,signal){
  const old=await fs.promises.lstat(source);
  const diff=await fs.promises.lstat(patch);
  insist(old.isFile()&&diff.isFile()&&diff.size>=headerBytes+8);
  const handles=[];
  try{
    const open=async(...args)=>{const handle=await fs.promises.open(...args);handles.push(handle);return handle;};
    const input=await open(patch,'r'),base=await open(source,'r');
    const buf=Buffer.alloc(128*1024);
    const read=async(handle,length,position)=>{
      signal?.throwIfAborted();
      let offset=0;
      while(offset<length){
        const {bytesRead}=await handle.read(buf,offset,length-offset,position+offset);
        insist(bytesRead>0);
        offset+=bytesRead;
      }
    };
    await read(input,headerBytes,0);
    insist(buf.toString('ascii',0,4)==='QPD1'&&buf.readUInt32BE(4)===file.size&&buf.readUInt32BE(8)===old.size);
    insist(buf.toString('hex',44,76)===file.digest&&buf.toString('hex',12,44)===await hashFile(source,signal));
    const output=await open(destination,'wx',0o600);
    const hash=createHash('sha256');
    let pos=headerBytes,written=0,count=0;
    while(pos<diff.size){
      await read(input,8,pos);
      pos+=8;
      let start=buf.readUInt32BE(),left=buf.readUInt32BE(4);
      const insert=start===literal;
      if(insert)start=pos;
      insist(++count<=65536&&left&&written+left<=file.size&&start+left<=(insert?diff.size:old.size));
      if(insert)pos+=left;
      while(left){
        const n=Math.min(left,buf.length);
        await read(insert?input:base,n,start);
        const part=buf.subarray(0,n);
        await output.writeFile(part);
        hash.update(part);
        left-=n;
        written+=n;
        start+=n;
      }
    }
    insist(written===file.size&&hash.digest('hex')===file.digest);
    await output.sync();
  }finally{await Promise.all(handles.map(handle=>handle.close()));}
}
module.exports={hashFile,applyDelta,literal,headerBytes};
