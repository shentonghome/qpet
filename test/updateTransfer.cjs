'use strict';
const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const os=require('node:os');
const {Updates}=require('../main/updates');
const {makeDelta}=require('../scripts/update-delta.cjs');
const {applyDelta}=require('../main/updateDelta');
const {assetFor,origin,endpoint,manifest,mirrorEndpoint,mirrorPrefix}=require('../main/release');
const root=fs.mkdtempSync(path.join(os.tmpdir(),'qpet-transfer-'));
const key=crypto.generateKeyPairSync('rsa',{modulusLength:2048});
const hash=data=>crypto.createHash('sha256').update(data).digest('hex');
const version='0.13.0',target='0.14.0',suffix=assetFor('win32','x64',true);
const name='QPet-'+target+'-'+suffix,delta=name+'.from-'+version+'.qpd';
const base=origin+'/releases/download/v'+target+'/';
const sums='SHA256SUMS.txt',sig=sums+'.sig';
const original=crypto.randomBytes(262144);
const full=Buffer.concat([original.subarray(0,76120),crypto.randomBytes(30),original.subarray(76120)]);
const patch=makeDelta(original,full);
const listing=(file,patch)=>{
  const assets=new Map();
  for(const a of [['android','arm64'],['linux','x64'],['darwin','arm64'],['darwin','x64'],['win32','x64',true],['win32','x64',false]])
    assets.set('QPet-'+target+'-'+assetFor(...a),file);
  const bytes=Buffer.from([...assets.keys()].map(id=>hash(file)+'  '+id+'\n').join(''));
  assets.set(sums,bytes);
  assets.set(sig,crypto.sign('sha256',manifest(target,bytes).payload,key.privateKey));
  if(patch)assets.set(delta,patch);
  return {assets,info:{draft:false,prerelease:false,tag_name:'v'+target,body:'<x>',
    assets:[...assets].map(([id,data])=>({name:id,size:data.length,state:'uploaded',
      digest:'sha256:'+hash(data),browser_download_url:base+id}))}};
};
const complete=listing(full),smaller=listing(full,patch);
let info=complete,mode='good',ranges=[],events=[],job;
function start(folder,source){
  const cache=path.join(root,folder);
  const request=async(url,{headers,credentials,redirect})=>{
    assert.equal(credentials,'omit');assert.equal(redirect,'manual');
    if(url===endpoint)return Response.json(info.info);
    assert(url.startsWith(base));
    const id=url.slice(base.length),data=info.assets.get(id);
    if(id===sums||id===sig)return new Response(data);
    ranges.push([id,headers.Range]);
    if(mode==='space')throw Object.assign(new Error(),{code:'ENOSPC'});
    if(mode==='network')throw new TypeError('Offline');
    if(mode==='short')return new Response(data.subarray(0,65536));
    if(mode==='pause')return new Response(new ReadableStream({start(c){
      const split=Math.min(65536,Math.floor(data.length/2));
      c.enqueue(data.subarray(0,split));c.enqueue(data.subarray(split));c.close();
    }}));
    if(mode==='bad-delta'&&id===delta)return new Response(Buffer.alloc(data.length,90));
    if(mode==='changed'&&headers.Range)return new Response('',{status:416});
    if(headers.Range&&mode!=='full'){
      const offset=Number(headers.Range.match(/\d+/)[0]);
      return new Response(data.subarray(offset),{status:206,headers:{
        'Content-Range':'bytes '+offset+'-'+(data.length-1)+'/'+data.length
      }});
    }
    return new Response(data);
  };
  job=new Updates({version,platform:'win32',arch:'x64',installed:true,key:key.publicKey,
    downloads:root,cache,source,request,changed:task=>{
      events.push(task);
      if(mode==='pause'&&task?.phase==='downloading'&&task.percent>0)job.pause();
    }});
  return job;
}
async function domesticRoutes(){
  const cnb='https://cnb.cool/HyperTu-Studio/QPet/-/releases/download/v'+target+'/';
  const pathFor=(mode)=>path.join(root,'domestic-'+mode);
  for(const scenario of ['offline','range','wrong-range','stale','forged','mismatch','newer','delta','damaged','redirect','broken-delta-offline','broken-delta-resume']){
    const usePatch=scenario==='delta'||scenario.startsWith('broken-delta-');
    const listingData=usePatch?smaller:complete;
    const payload=structuredClone(listingData.info);
    const github=structuredClone(listingData.info);
    if(scenario==='stale')payload.tag_name='v'+version;
    if(scenario==='newer')github.tag_name='v'+version;
    if(scenario==='mismatch')payload.assets.find(a=>a.name===name).digest='sha256:'+hash('changed');
    const body=Buffer.from(JSON.stringify(payload));
    const signed=crypto.sign('sha256',Buffer.concat([Buffer.from(mirrorPrefix),body]),key.privateKey);
    if(scenario==='forged')signed[5]^=1;
    const queries=[];
    const split=usePatch?Math.floor(patch.length/2):65536;
    const request=async(url,{headers})=>{
      if(url===mirrorEndpoint)return Response.json({payload:body.toString('base64'),signature:signed.toString('base64')});
      const mirror=url.startsWith(cnb);
      if(!mirror&&scenario==='offline')throw Error('GitHub unavailable');
      if(url===endpoint)return Response.json(github);
      assert(mirror||url.startsWith(base));
      const id=url.slice((mirror?cnb:base).length),bytes=listingData.assets.get(id);
      assert(bytes);
      if(id===sums||id===sig)return new Response(bytes);
      queries.push([mirror,headers.Range]);
      if(scenario==='broken-delta-offline'&&id===delta){
        if(!mirror)throw Error('secondary unavailable');
        return new Response(Buffer.alloc(bytes.length));
      }
      if(scenario==='broken-delta-resume'&&id===delta&&!headers.Range){
        if(mirror)return new Response(Buffer.alloc(bytes.length));
        let sent=false;
        return new Response(new ReadableStream({pull(controller){
          if(sent)throw Error('disconnected mid-transfer');
          sent=true;
          controller.enqueue(bytes.subarray(0,split));
        }}));
      }
      if(mirror&&scenario==='redirect')return Response.redirect('https://asset.cnb.cool.example.org/fake');
      if(mirror&&scenario==='damaged')return new Response(Buffer.alloc(bytes.length));
      if(mirror&&['range','wrong-range','delta'].includes(scenario))return new Response(bytes.subarray(0,split));
      if(headers.Range){
        const offset=scenario==='wrong-range'?split+1:split;
        return new Response(bytes.subarray(offset),{status:206,headers:{'Content-Range':'bytes '+offset+'-'+(bytes.length-1)+'/'+bytes.length}});
      }
      return new Response(bytes);
    };
    const channel=new Updates({version,platform:'win32',arch:'x64',installed:true,key:key.publicKey,request,
      downloads:root,cache:pathFor(scenario),source:usePatch?path.join(root,'baseline.exe'):null});
    let result=await channel.start('download',{file:name,version:target});
    if(scenario==='broken-delta-resume'){
      assert.equal(result.code,'NETWORK');
      assert.deepEqual(fs.readFileSync(channel.patch),patch.subarray(0,split));
      result=await channel.start('resume');
    }
    assert(result.downloaded,scenario);
    assert.deepEqual(fs.readFileSync(channel.path),full);
    if(scenario==='broken-delta-offline')assert.deepEqual(queries,[[true,undefined],[false,undefined],[true,undefined]]);
    else if(scenario==='broken-delta-resume')assert.deepEqual(queries,[[true,undefined],[false,undefined],[true,'bytes='+split+'-']]);
    else if(scenario==='range'||usePatch)assert.deepEqual(queries,[[true,undefined],[false,'bytes='+split+'-']]);
    else if(scenario==='wrong-range')assert.deepEqual(queries,[[true,undefined],[false,'bytes='+split+'-'],[false,undefined]]);
    else if(scenario==='redirect'||scenario==='damaged')assert.deepEqual(queries,[[true,undefined],[false,undefined]]);
    else assert.deepEqual(queries,[[['offline','newer'].includes(scenario),undefined]]);
  }
}
async function run(){
  const offer={version:target,file:name};
  for(const modeAfter of ['good','full','changed']){
    mode='pause';ranges=[];events=[];
    start(modeAfter);
    const pending=job.start('download',offer);
    assert.equal((await job.start('download',offer)).code,'BUSY');
    assert.equal((await pending).code,'PAUSED');
    assert.equal(fs.statSync(job.partial).size,65536);
    mode=modeAfter;
    start(modeAfter);
    assert.equal(job.task.phase,'paused');
    assert((await job.start('resume')).downloaded);
    assert.equal(ranges[1][1],'bytes=65536-');
    if(modeAfter==='full')assert(events.some(task=>task?.reason==='NO_RANGE'));
    if(modeAfter==='changed')assert.equal(ranges[2][1],undefined);
    assert.deepEqual(fs.readFileSync(job.path),full);
    start(modeAfter);
    assert.equal(job.task.phase,'ready');
    assert((await job.start('verify')).downloaded);
    fs.writeFileSync(job.path,Buffer.alloc(full.length));
    assert.equal((await job.start('verify')).code,'VERIFY');
  }
  for(const [m,code] of [['network','NETWORK'],['short','SHORT'],['space','SPACE']]){
    mode=m;
    start(m);
    assert.equal((await job.start('download',offer)).code,code);
    await job.cancel();
    assert.equal(fs.existsSync(job.partial),false);
    assert.equal(fs.existsSync(job.note),false);
  }
  mode='short';start('replace');
  await job.start('download',offer);
  const revised=crypto.randomBytes(full.length);
  info=listing(revised);
  ranges=[];mode='good';
  assert((await job.start('resume')).downloaded);
  assert.equal(ranges[0][1],undefined);
  assert.equal(job.task.reason,'CHANGED');
  assert.deepEqual(fs.readFileSync(job.path),revised);
  const src=path.join(root,'baseline.exe');
  fs.writeFileSync(src,original);
  info=smaller;
  const prior=fs.mkdtempSync(path.join(root,'QPet-'));
  fs.writeFileSync(path.join(prior,'QPet-'+version+'-'+suffix),original);
  const history=path.join(root,'history');
  fs.mkdirSync(history);
  fs.writeFileSync(path.join(history,'transfer.json'),JSON.stringify({version,suffix,phase:'ready',folder:path.basename(prior)}));
  mode='pause';ranges=[];
  start('history');
  assert.equal((await job.start('download',offer)).code,'PAUSED');
  const written=fs.statSync(job.patch).size;
  mode='good';
  start('history');
  assert.equal(job.task.percent,Math.floor(written*100/patch.length));
  assert((await job.start('resume')).downloaded);
  assert.deepEqual(ranges,[[delta,undefined],[delta,'bytes='+written+'-']]);
  assert.deepEqual(fs.readFileSync(job.path),full);
  for(const m of ['good','bad-delta','wrong-base']){
    mode=m;
    ranges=[];
    if(mode==='wrong-base')fs.writeFileSync(src,Buffer.alloc(original.length));
    start(m+'-delta',src);
    assert((await job.start('download',offer)).downloaded);
    assert.deepEqual(ranges.map(a=>a[0]),m==='good'?[delta]:[delta,name]);
    assert.deepEqual(fs.readFileSync(job.path),full);
  }
  fs.writeFileSync(src,original);
  const invalid=Buffer.from(patch);
  invalid.writeUInt32BE(0,80);
  const bad=path.join(root,'invalid.qpd');
  fs.writeFileSync(bad,invalid);
  await assert.rejects(applyDelta(src,bad,path.join(root,'bad.exe'),{size:full.length,digest:hash(full)}));
  await domesticRoutes();
  console.log('Update transfer: interrupted/resumed, stale range, cache recovery, file replacement, space, signature, delta and fallback passed.');
}
run().catch(error=>{console.error(error);process.exitCode=1;}).finally(()=>fs.rmSync(root,{recursive:true,force:true}));
