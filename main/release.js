'use strict';
const {verify,createHash}=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');

const repo='shentonghome/qpet';
const origin='https://github.com/'+repo;
const endpoint='https://api.github.com/repos/'+repo+'/releases/latest';
const domestic='https://cnb.cool/HyperTu-Studio/QPet/-/';
const mirrorEndpoint=domestic+'git/raw/main/latest.json';
const mirrorPrefix='QPet mirror for '+repo+'\n';
const suffixes=['android.apk','linux-x64.AppImage','mac-arm64.dmg','mac-x64.dmg','win-x64-setup.exe','win-x64.zip'];
const semver=/^(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/;
const sums='SHA256SUMS.txt';
const sidecar=sums+'.sig';
function insist(ok){
  if(!ok)throw Error('发行包资料不完整或验证失败');
}
function newer(version,current){
  insist(semver.test(version)&&semver.test(current));
  const a=version.split('.').map(Number),b=current.split('.').map(Number);
  for(let i=0;i<3;i++)if(a[i]!==b[i])return a[i]>b[i];
  return false;
}
function assetFor(platform,arch,installed){
  if(platform==='win32'&&arch==='x64')return installed?'win-x64-setup.exe':'win-x64.zip';
  if(platform==='darwin'&&['arm64','x64'].includes(arch))return 'mac-'+arch+'.dmg';
  if(platform==='linux'&&arch==='x64')return 'linux-x64.AppImage';
  if(platform==='android')return 'android.apk';
  return null;
}
function describe(data,current,suffix){
  insist(data&&data.draft===false&&data.prerelease===false&&typeof data.tag_name==='string');
  const version=data.tag_name.slice(1);
  insist(data.tag_name==='v'+version&&semver.test(version));
  const result={version,latest:!newer(version,current),notes:String(data.body||'').slice(0,3200),
    page:origin+'/releases/tag/v'+version};
  if(result.latest||!suffix)return result;
  insist(Array.isArray(data.assets)&&suffixes.includes(suffix));
  const name='QPet-'+version+'-'+suffix;
  const asset=(name,max)=>{
    const found=data.assets.filter(a=>a.name===name);
    insist(found.length===1);
    const a=found[0];
    const url=origin+'/releases/download/v'+version+'/'+name;
    insist(a.state==='uploaded'&&a.browser_download_url===url&&Number.isSafeInteger(a.size)&&a.size>0&&a.size<=max);
    insist(/^sha256:[a-f0-9]{64}$/.test(a.digest));
    return {url,size:a.size,digest:a.digest.slice(7),name};
  };
  if(!data.assets.some(a=>a.name===sidecar))return result;
  const file=asset(name,512*1024*1024);
  // Optional transport only. A missing or invalid delta must never hide the
  // complete signed release or replace its expected hash.
  const patch=name+'.from-'+current+'.qpd';
  if(data.assets.some(a=>a.name===patch)){
    try{result.delta=asset(patch,Math.floor(file.size*0.8));}catch{/* use full package */}
  }
  return {...result,file,sums:asset(sums,16384),signature:asset(sidecar,1024)};
}
// A release signature always covers the complete, canonical list and its
// version. A valid old manifest cannot authorise an asset under another tag.
function manifest(version,bytes){
  insist(semver.test(version)&&Buffer.isBuffer(bytes)&&bytes.length<=16384);
  const text=bytes.toString('utf8');
  const lines=text.split('\n');
  insist(lines.length===suffixes.length+1&&lines.pop()===''&&Buffer.from(text).equals(bytes));
  const hashes={};
  for(const [i,suffix] of suffixes.entries()){
    const id='QPet-'+version+'-'+suffix;
    const hash=lines[i].slice(0,64);
    insist(/^[a-f0-9]{64}$/.test(hash)&&lines[i]===hash+'  '+id);
    hashes[id]=hash;
  }
  return {hashes,payload:Buffer.concat([Buffer.from('QPet update for '+repo+' v'+version+'\n'),bytes])};
}
function trusted(key,info,bytes,signature){
  const {hashes,payload}=manifest(info.version,bytes);
  insist(verify('sha256',payload,key,signature)&&hashes[info.file.name]===info.file.digest);
  return true;
}
function publicKey(){
  return fs.readFileSync(path.join(__dirname,'..','assets','release-public.pem'));
}
function validAsset(asset,bytes){
  insist(asset.size===bytes.length&&asset.digest===createHash('sha256').update(bytes).digest('hex'));
  return bytes;
}
// Only a signed index can opt into CNB. It contains the same canonical
// GitHub links as describe() expects, never a network-chosen mirror URL.
function mirrorIndex(key,raw,current,suffix){
  insist(raw.length<=131072);
  const {payload,signature}=JSON.parse(raw);
  const decode=value=>{
    insist(typeof value==='string'&&value.length>0);
    const bytes=Buffer.from(value,'base64');
    insist(bytes.toString('base64')===value);
    return bytes;
  };
  const bytes=decode(payload);
  insist(verify('sha256',Buffer.concat([Buffer.from(mirrorPrefix),bytes]),key,decode(signature)));
  const info=describe(JSON.parse(bytes),current,suffix);
  insist(info.latest||!suffix||info.file);
  return info;
}
function routes(github,mirror){
  if(!mirror||github&&newer(github.version,mirror.version))return github;
  const both=github?.version===mirror.version;
  const result=both?github:mirror;
  for(const type of ['sums','signature','file','delta']){
    const a=result[type],b=mirror[type];
    if(a&&a.size===b?.size&&a.digest===b.digest&&a.name===b.name)
      a.mirror=domestic+'releases/download/v'+result.version+'/'+a.name;
  }
  return result;
}
module.exports={origin,endpoint,newer,assetFor,describe,manifest,trusted,publicKey,validAsset,
  mirrorEndpoint,mirrorPrefix,mirrorIndex,routes};
