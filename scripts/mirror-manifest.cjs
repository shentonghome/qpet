'use strict';
// A transport index never replaces SHA256SUMS or its detached signature.
// Only sign metadata for an already verified, complete local release.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const release=require('../main/release');
const prefix=Buffer.from('QPet mirror for shentonghome/qpet\n','utf8');
function prepare(version,dir){
  assert.match(version,/^\d+\.\d+\.\d+$/);
  const read=n=>fs.readFileSync(path.join(dir,n));
  const data=JSON.parse(read('latest.json'));
  assert.equal(data.tag_name,'v'+version);
  const sums=read('SHA256SUMS.txt'),signature=read('SHA256SUMS.txt.sig');
  const {hashes,payload}=release.manifest(version,sums);
  assert(crypto.verify('sha256',payload,release.publicKey(),signature));
  const seen=new Set();
  const assets=data.assets.map(({name,digest,size,state,browser_download_url})=>{
    const delta=name.match(/^(.*)\.from-(\d+\.\d+\.\d+)\.qpd$/);
    assert(!seen.has(name));seen.add(name);
    if(delta)assert(hashes[delta[1]]&&release.newer(version,delta[2]));
    else assert(hashes[name]||name==='SHA256SUMS.txt'||name==='SHA256SUMS.txt.sig');
    const bytes=read(delta?path.join('deltas',name):name);
    assert.equal(state,'uploaded');
    assert.equal(browser_download_url,release.origin+'/releases/download/v'+version+'/'+name);
    assert.equal(size,bytes.length);
    assert.equal(digest,'sha256:'+crypto.createHash('sha256').update(bytes).digest('hex'));
    if(hashes[name])assert.equal(digest,'sha256:'+hashes[name]);
    return {name,digest,size,state,browser_download_url};
  });
  for(const name of [...Object.keys(hashes),'SHA256SUMS.txt','SHA256SUMS.txt.sig'])assert(seen.has(name));
  const index={tag_name:data.tag_name,draft:false,prerelease:false,body:String(data.body||'').slice(0,3200),assets};
  assert(data.draft===false&&data.prerelease===false);
  const body=Buffer.from(JSON.stringify(index));
  assert(body.length<48000);
  return {body,input:Buffer.concat([prefix,body])};
}
function save(dir,body,signature){
  const target=path.join(dir,'mirror');
  fs.mkdirSync(target,{recursive:true});
  fs.writeFileSync(path.join(target,'latest.json'),JSON.stringify({payload:body.toString('base64'),
    signature:signature.toString('base64')})+'\n',{flag:'wx'});
}
module.exports={prepare,save};
