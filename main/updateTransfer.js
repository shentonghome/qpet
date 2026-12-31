'use strict';
const fs=require('node:fs');
const {hashFile}=require('./updateDelta');
const allowed=new Set(['api.github.com','github.com','release-assets.githubusercontent.com','objects.githubusercontent.com']);
const domestic=new Set(['cnb.cool','asset.cnb.cool']);
const fault=code=>Object.assign(Error(code),{reason:code});
function codeOf(error){
  if(error?.reason)return error.reason;
  if(['ENOSPC','EDQUOT'].includes(error?.code))return 'SPACE';
  if(['EACCES','EROFS','EPERM','EISDIR','ENOENT','ENOTDIR','EIO','EBUSY'].includes(error?.code))return 'STORAGE';
  return 'NETWORK';
}
async function response(request,url,signal,from=0){
  const hosts=new URL(url).hostname==='cnb.cool'?domestic:allowed;
  for(let i=0;i<4;i++){
    signal.throwIfAborted();
    const u=new URL(url);
    if(u.protocol!=='https:'||u.username||u.password||u.port||!hosts.has(u.hostname))break;
    const headers={'User-Agent':'QPet/updates','Accept-Encoding':'identity',
      Accept:u.hostname==='api.github.com'?'application/vnd.github+json':'application/octet-stream'};
    if(from)headers.Range='bytes='+from+'-';
    const r=await request(u.href,{redirect:'manual',signal,credentials:'omit',headers});
    if([301,302,303,307,308].includes(r.status)&&r.headers.get('location')){
      await r.body?.cancel();
      url=new URL(r.headers.get('location'),url);
      continue;
    }
    return r;
  }
  throw fault('VERIFY');
}
// Each leg has a short idle timeout, separate from the user's pause or
// cancellation and the longer overall watchdog. A live download may take
// much longer. Always close the file before trying the same range elsewhere.
async function leg(signal,timeout,run){
  const controller=new AbortController();
  let timer;
  const abort=()=>controller.abort();
  const touch=()=>{
    clearTimeout(timer);
    timer=setTimeout(abort,timeout);
  };
  signal.throwIfAborted();
  signal.addEventListener('abort',abort,{once:true});
  touch();
  try{
    const result=await run(controller.signal,touch);
    controller.signal.throwIfAborted();
    return result;
  }finally{
    clearTimeout(timer);
    signal.removeEventListener('abort',abort);
  }
}
async function routed(asset,signal,run,filename){
  if(!asset.mirror)return run(asset.url,signal,()=>{});
  try{
    return await leg(signal,14000,(s,touch)=>run(asset.mirror,s,touch));
  }catch(error){
    signal.throwIfAborted();
    if(['STORAGE','SPACE'].includes(codeOf(error)))throw error;
    try{
      return await run(asset.url,signal,()=>{});
    }catch(backup){
      signal.throwIfAborted();
      // Retry a valid partial from the backup. Only choose the signed
      // full file if the rejected delta left nothing to resume.
      if(filename&&asset.name?.endsWith('.qpd')&&codeOf(error)==='VERIFY'&&
        codeOf(backup)==='NETWORK'&&!(await regular(filename))?.size)throw error;
      throw backup;
    }
  }
}
async function bytes(request,url,signal,limit){
  const r=await response(request,url,signal);
  if(r.status!==200||!r.body||Number(r.headers.get('content-length'))>limit){
    await r.body?.cancel();
    throw fault(r.status===200?'VERIFY':'NETWORK');
  }
  const chunks=[];
  let total=0;
  for await(const part of r.body){
    signal.throwIfAborted();
    total+=part.length;
    if(total>limit)throw fault('VERIFY');
    chunks.push(part);
  }
  return Buffer.concat(chunks);
}
async function regular(filename){
  try{
    const stat=await fs.promises.lstat(filename);
    if(!stat.isFile()||stat.nlink!==1)throw fault('STORAGE');
    return stat;
  }catch(error){if(error.code!=='ENOENT')throw error;}
}
async function enough(dir,required){
  const space=await fs.promises.statfs(dir);
  if(space.bsize*space.bavail<required)throw fault('SPACE');
}
async function transfer(options){
  const {asset,filename,signal,refresh}=options;
  return routed(asset,signal,async(url,attempt,touch)=>{
    refresh();
    try{
      return await receive({...options,asset:{...asset,url},signal:attempt,refresh:()=>{refresh();touch();}});
    }catch(error){
      if(codeOf(error)==='VERIFY'&&await regular(filename))await fs.promises.unlink(filename);
      throw error;
    }
  },filename);
}
async function receive({request,asset,filename,signal,progress,restart,refresh}){
  let offset=(await regular(filename))?.size||0;
  if(offset>asset.size){await fs.promises.unlink(filename);offset=0;restart('CHANGED');}
  const needed=asset.size-offset;
  await enough(require('node:path').dirname(filename),needed);
  if(needed>0){
    let r=await response(request,asset.url,signal,offset);
    if(offset&&[200,206,416].includes(r.status)){
      const expected='bytes '+offset+'-'+(asset.size-1)+'/'+asset.size;
      if(r.status!==206||r.headers.get('content-range')!==expected){
        restart(r.status===200?'NO_RANGE':'CHANGED');
        if(r.status!==200){
          await r.body?.cancel();
          r=await response(request,asset.url,signal);
        }
        offset=0;
      }
    }
    const length=r.headers.get('content-length');
    if(r.status!==(offset?206:200)||!r.body||length!==null&&Number(length)!==asset.size-offset){
      await r.body?.cancel();
      throw fault(r.status===404?'MISSING':r.ok?'SHORT':'NETWORK');
    }
    let handle;
    try{
      if(!offset)await fs.promises.unlink(filename).catch(e=>{if(e.code!=='ENOENT')throw e;});
      handle=await fs.promises.open(filename,offset?'a':'wx',0o600);
      const stat=await handle.stat();
      if(!stat.isFile()||stat.nlink!==1||stat.size!==offset)throw fault('STORAGE');
      let last=-1;
      progress(Math.floor(100*offset/asset.size));
      for await(const data of r.body){
        signal.throwIfAborted();
        refresh();
        if(offset+data.length>asset.size)throw fault('VERIFY');
        await handle.writeFile(data);
        offset+=data.length;
        const done=Math.floor(100*offset/asset.size);
        if(done!==last)progress(last=done);
      }
      await handle.sync();
    }catch(error){await r.body?.cancel().catch(()=>{});throw error;}
    finally{await handle?.close();}
    if(offset!==asset.size)throw fault('SHORT');
  }
  signal.throwIfAborted();
  if(await hashFile(filename,signal)!==asset.digest)throw fault('VERIFY');
}
module.exports={bytes,transfer,regular,enough,codeOf,fault,leg,routed};
